---------------------------- MODULE RoomTiming ----------------------------
(***************************************************************************)
(* One room's life over time: players' socket events and the three per-  *)
(* room timers (bot turn, auto-deal, sweep), in every order they can      *)
(* happen.                                                                *)
(*                                                                         *)
(* Node runs one handler or one timer callback at a time, to completion,  *)
(* so each action below is one of those, atomic exactly as in the code.   *)
(* A pending timer may fire at any point: the model ignores the 1.5 s /   *)
(* 10 s / 60 s delays. That over-approximates the orders possible, which  *)
(* is safe for invariants: a pass covers every real order too.            *)
(*                                                                         *)
(* The cards are abstracted away. A turn either hands the turn on or ends *)
(* the round, knocking out any players but one. The card promises are     *)
(* verify-cards'.                                                         *)
(***************************************************************************)
EXTENDS Naturals, FiniteSets

CONSTANTS
    N,      \* seats 1..N, in roster (= seating = turn) order
    Bots    \* the seats a bot holds; the rest are humans

Seats  == 1..N
Humans == Seats \ Bots

VARIABLES
    exists,     \* the room is in RoomManager's map (rooms.ts destroy() removes it)
    phase,      \* "lobby" | "playing" | "roundEnd" | "gameEnd"
    out,        \* seats with outInRound # null: eliminated or departed (state.ts inMatch)
    departed,   \* seats given up (Player.departed; in the lobby, spliced out)
    connected,  \* human seats with a live, seated socket (socketServer.ts connected())
    turn,       \* round.currentTurnPlayerId while playing, else 0
    timers,     \* pending timers for this room (roomTimers.ts), by purpose
    dealSeat,   \* the seat the pending auto-deal will deal as (captured at consider time)
    sweptAttended \* history: a sweep destroyed the room while a human was connected

vars == <<exists, phase, out, departed, connected, turn, timers, dealSeat, sweptAttended>>

Purposes == {"botTurn", "autoDeal", "roomSweep"}

InMatch(o) == Seats \ o

(* roomSweep.ts unattended(): no seat held by a connected human who has not left. *)
Unattended(d, c) == (c \cap (Humans \ d)) = {}

(* state.ts spectating(): out, not departed, a human, connected. *)
Spectating(s, o, d, c) == s \in o /\ s \notin d /\ s \in Humans /\ s \in c

Min(S) == CHOOSE x \in S : \A y \in S : x <= y

(* autoDeal.ts autoDealSeat(): 0 for null. *)
AutoDealSeat(ph, o, d, c) ==
    IF ph = "roundEnd"
       /\ InMatch(o) # {}
       /\ InMatch(o) \subseteq Bots
       /\ \E s \in Seats : Spectating(s, o, d, c)
    THEN Min(InMatch(o))
    ELSE 0

(* game.ts nextPlayerId(): the next seat after t, cyclically, among those in turn order. *)
NextTurn(o, t) ==
    LET later == {s \in InMatch(o) : s > t}
        others == InMatch(o) \ {t}
    IN IF later # {} THEN Min(later) ELSE Min(others)

(***************************************************************************)
(* What follows every new position (rooms.ts publish / afterNewPosition), *)
(* as functions of the position, returning the new timers and deal seat.  *)
(***************************************************************************)

(* publish(): autoDeal.consider then roomSweep.consider, over the live connected set. *)
PublishTimers(ph, o, d, c, tm) ==
    LET seat == AutoDealSeat(ph, o, d, c)
        tm1  == IF seat = 0 THEN tm \ {"autoDeal"}
                ELSE tm \cup {"autoDeal"}
        tm2  == IF Unattended(d, c) THEN tm1 \cup {"roomSweep"}
                ELSE tm1 \ {"roomSweep"}
    IN tm2

PublishDealSeat(ph, o, d, c, tm, ds) ==
    LET seat == AutoDealSeat(ph, o, d, c)
    IN IF seat = 0 THEN 0
       ELSE IF "autoDeal" \in tm THEN ds   \* already pending: consider() leaves it alone
       ELSE seat

(* botTurns.ts run(): schedule only if none is pending and a bot is to play. *)
RunBots(ph, t, tm) ==
    IF "botTurn" \in tm THEN tm
    ELSE IF ph = "playing" /\ t \in Bots THEN tm \cup {"botTurn"}
    ELSE tm

(* Set every variable a new position leaves, then publish and run bots: afterNewPosition(). *)
AfterNewPosition(ph, o, d, c, t) ==
    /\ phase' = ph
    /\ out' = o
    /\ departed' = d
    /\ connected' = c
    /\ turn' = t
    /\ timers' = RunBots(ph, t, PublishTimers(ph, o, d, c, timers))
    /\ dealSeat' = PublishDealSeat(ph, o, d, c, timers, dealSeat)

(* attendanceChanged(): publish() only, no bot run. *)
PublishOnly(c) ==
    /\ connected' = c
    /\ timers' = PublishTimers(phase, out, departed, c, timers)
    /\ dealSeat' = PublishDealSeat(phase, out, departed, c, timers, dealSeat)
    /\ UNCHANGED <<exists, phase, out, departed, turn, sweptAttended>>

(* rooms.ts destroy(): cancelRoom, then removeRoom. *)
Destroy ==
    /\ exists' = FALSE
    /\ timers' = {}
    /\ dealSeat' = 0

(***************************************************************************)
(* A turn by seat p, as the engine resolves it (game.ts takeTurn and      *)
(* callYaniv): either the turn passes, or the round is scored, eliminating *)
(* any players except one who scored 0 (the caller, or the Assafer).      *)
(* Then afterNewPosition.                                                  *)
(***************************************************************************)
Move(p) ==
    \/ AfterNewPosition("playing", out, departed, connected, NextTurn(out, p))
    \/ \E zero \in InMatch(out) : \E knocked \in SUBSET (InMatch(out) \ {zero}) :
         LET o2 == out \cup knocked
         IN AfterNewPosition(IF Cardinality(InMatch(o2)) <= 1 THEN "gameEnd" ELSE "roundEnd",
                             o2, departed, connected, 0)

(* game.ts dealRound(): a new round, opened by some seat still in the match. *)
Deal(o) == \E opener \in InMatch(o) :
    AfterNewPosition("playing", o, departed, connected, opener)

(***************************************************************************)
(* Human socket events (socketServer.ts handlers into rooms.ts).          *)
(***************************************************************************)

(* startGame: the host deals the first round, bots seated. Any connected human stands in for the host. *)
Start(h) ==
    /\ exists /\ phase = "lobby" /\ h \in connected
    /\ Cardinality(InMatch(out)) >= 2
    /\ Deal(out)
    /\ UNCHANGED <<exists, sweptAttended>>

HumanMove(h) ==
    /\ exists /\ phase = "playing" /\ turn = h /\ h \in connected
    /\ Move(h)
    /\ UNCHANGED <<exists, sweptAttended>>

(* startNextRound: any player still in the match. *)
HumanDeal(h) ==
    /\ exists /\ phase = "roundEnd" /\ h \in connected /\ h \in InMatch(out)
    /\ Deal(out)
    /\ UNCHANGED <<exists, sweptAttended>>

(* playAgain: anyone still in the room; eliminations cleared, departures kept. *)
PlayAgain(h) ==
    /\ exists /\ phase = "gameEnd" /\ h \in connected
    /\ Cardinality(InMatch(departed)) >= 2
    /\ Deal(departed)
    /\ UNCHANGED <<exists, sweptAttended>>

(* exitToMenu -> rooms.ts leave(): removePlayer, seat cleared before anything is published,
   then destroy if abandoned, else afterNewPosition. *)
Leave(h) ==
    /\ exists /\ h \in connected
    /\ LET d2 == departed \cup {h}
           o2 == out \cup {h}
           c2 == connected \ {h}
           t2 == IF phase = "playing" /\ turn = h THEN NextTurn(out, h) ELSE turn
           over == phase \notin {"lobby", "gameEnd"} /\ Cardinality(InMatch(o2)) <= 1
           ph2 == IF over THEN "gameEnd" ELSE phase
           abandoned == Humans \subseteq d2
       IN IF abandoned
          THEN /\ Destroy
               /\ phase' = ph2 /\ out' = o2 /\ departed' = d2 /\ connected' = c2
               /\ turn' = t2
               /\ UNCHANGED sweptAttended
          ELSE /\ AfterNewPosition(ph2, o2, d2, c2, IF ph2 = "playing" THEN t2 ELSE 0)
               /\ UNCHANGED <<exists, sweptAttended>>

(* kickPlayer: the host frees another seat in the lobby. *)
Kick(h, k) ==
    /\ exists /\ phase = "lobby" /\ h \in connected
    /\ k \in Humans /\ k # h /\ k \notin departed
    /\ AfterNewPosition("lobby", out \cup {k}, departed \cup {k}, connected \ {k}, 0)
    /\ UNCHANGED <<exists, sweptAttended>>

(* The socket drops: nothing mutates, attendanceChanged publishes. *)
Disconnect(h) ==
    /\ h \in connected
    /\ PublishOnly(connected \ {h})

(* resumeSeat (or joinRoom handing an account its seat back): bind, then attendanceChanged. *)
Resume(h) ==
    /\ exists /\ h \notin connected /\ h \notin departed
    /\ PublishOnly(connected \cup {h})

(***************************************************************************)
(* Timer callbacks. The registry forgets a timer before running it.       *)
(***************************************************************************)

(* botTurns.ts: play the bot whose turn it is, publish, schedule again. Nothing if the seat
   stopped being one to play during the pause. *)
BotTimer ==
    /\ "botTurn" \in timers
    /\ IF exists /\ phase = "playing" /\ turn \in Bots
       THEN /\ \E p \in {turn} :
                 \/ /\ phase' = "playing" /\ out' = out /\ departed' = departed
                    /\ connected' = connected
                    /\ LET t2 == NextTurn(out, p) IN
                         /\ turn' = t2
                         /\ timers' = RunBots("playing", t2,
                                PublishTimers("playing", out, departed, connected, timers \ {"botTurn"}))
                         /\ dealSeat' = PublishDealSeat("playing", out, departed, connected,
                                                        timers \ {"botTurn"}, dealSeat)
                 \/ \E zero \in InMatch(out) : \E knocked \in SUBSET (InMatch(out) \ {zero}) :
                      LET o2 == out \cup knocked
                          ph2 == IF Cardinality(InMatch(o2)) <= 1 THEN "gameEnd" ELSE "roundEnd"
                      IN /\ phase' = ph2 /\ out' = o2 /\ departed' = departed
                         /\ connected' = connected /\ turn' = 0
                         /\ timers' = RunBots(ph2, 0,
                                PublishTimers(ph2, o2, departed, connected, timers \ {"botTurn"}))
                         /\ dealSeat' = PublishDealSeat(ph2, o2, departed, connected,
                                                        timers \ {"botTurn"}, dealSeat)
            /\ UNCHANGED <<exists, sweptAttended>>
       ELSE /\ timers' = timers \ {"botTurn"}
            /\ UNCHANGED <<exists, phase, out, departed, connected, turn, dealSeat, sweptAttended>>

(* autoDeal.ts: startNextRound as the captured seat; losing the race means doing nothing. *)
AutoDealTimer ==
    /\ "autoDeal" \in timers
    /\ IF exists /\ phase = "roundEnd" /\ dealSeat \in InMatch(out)
       THEN \E opener \in InMatch(out) :
              LET tm == timers \ {"autoDeal"} IN
              /\ phase' = "playing" /\ out' = out /\ departed' = departed
              /\ connected' = connected /\ turn' = opener
              /\ timers' = RunBots("playing", opener, PublishTimers("playing", out, departed, connected, tm))
              /\ dealSeat' = PublishDealSeat("playing", out, departed, connected, tm, 0)
              /\ UNCHANGED <<exists, sweptAttended>>
       ELSE /\ timers' = timers \ {"autoDeal"}
            /\ dealSeat' = 0
            /\ UNCHANGED <<exists, phase, out, departed, connected, turn, sweptAttended>>

(* rooms.ts sweep(): destroy only if still unattended over the live connections. *)
SweepTimer ==
    /\ "roomSweep" \in timers
    /\ IF exists /\ Unattended(departed, connected)
       THEN /\ Destroy
            /\ sweptAttended' = (sweptAttended \/ ~Unattended(departed, connected))
            /\ UNCHANGED <<phase, out, departed, connected, turn>>
       ELSE /\ timers' = timers \ {"roomSweep"}
            /\ UNCHANGED <<exists, phase, out, departed, connected, turn, dealSeat, sweptAttended>>

(* After a room ends, a new room may get the same code (RoomManager reuses free codes). A
   timer that outlived the old room would act on the new one. *)
Recreate ==
    /\ ~exists
    /\ exists' = TRUE /\ phase' = "lobby" /\ out' = {} /\ departed' = {}
    /\ connected' = Humans /\ turn' = 0
    /\ UNCHANGED <<timers, dealSeat, sweptAttended>>

Init ==
    /\ exists = TRUE
    /\ phase = "lobby"
    /\ out = {}
    /\ departed = {}
    /\ connected = Humans
    /\ turn = 0
    /\ timers = {}
    /\ dealSeat = 0
    /\ sweptAttended = FALSE

Next ==
    \/ \E h \in Humans :
         \/ Start(h) \/ HumanMove(h) \/ HumanDeal(h) \/ PlayAgain(h)
         \/ Leave(h) \/ Disconnect(h) \/ Resume(h)
         \/ \E k \in Humans : Kick(h, k)
    \/ BotTimer \/ AutoDealTimer \/ SweepTimer
    \/ Recreate

Spec == Init /\ [][Next]_vars

(***************************************************************************)
(* Properties                                                              *)
(***************************************************************************)

TypeOK ==
    /\ exists \in BOOLEAN
    /\ phase \in {"lobby", "playing", "roundEnd", "gameEnd"}
    /\ out \subseteq Seats /\ departed \subseteq out
    /\ connected \subseteq Humans \ departed
    /\ turn \in 0..N
    /\ timers \subseteq Purposes
    /\ dealSeat \in 0..N

(* A destroyed room has nothing waiting: no timer outlives it to act on a reused code. *)
NoStaleTimers == ~exists => timers = {}

(* A room nobody human is left in is gone, not kept running bots for nobody. *)
NoAbandonedRoom == exists => ~(Humans \subseteq departed)

(* While a round is played, the turn is a seat still in the match. *)
TurnInMatch == (exists /\ phase = "playing") => turn \in InMatch(out)

(* A bot whose turn it is always has its turn coming: the table never stalls on a bot. *)
BotsNeverStall == (exists /\ phase = "playing" /\ turn \in Bots) => "botTurn" \in timers

(* A scored round only bots are still playing, watched by somebody, is always dealt on. *)
AutoDealPending ==
    (exists /\ AutoDealSeat(phase, out, departed, connected) # 0) =>
        /\ "autoDeal" \in timers
        /\ dealSeat \in InMatch(out) \cap Bots

(* A room nobody is connected to is always on its way to being swept. *)
SweepPending == (exists /\ Unattended(departed, connected)) => "roomSweep" \in timers

(* And a sweep never destroys a room somebody is connected to. *)
NeverSweepsAttended == ~sweptAttended
=============================================================================
