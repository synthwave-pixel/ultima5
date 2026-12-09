# Ultima V: camp shortcuts for moongates and midnight reagents — design

Status: approved 2026-12-09; built on feat/camp-shortcuts (campShortcuts.ts).

## Why

Ultima IV's camp now asks what to wait for (its spec: ultima4 `docs/superpowers/specs/2026-12-09-u4-timed-camp-design.md`).
Ultima V's camp already asks for hours, but the things worth waiting for run by the clock, to the minute, and a player
has to work out the hours themselves:

- **Moongates** rise over buried moonstones at 20:00 and sink at 05:00. From 20:00 to 23:59 a gate leads where today's
  Felucca points. From 00:00 to 00:09, any gate leads to the Shrine of Spirituality. From 00:10 to 04:59 it leads where
  the new day's Trammel points.
- **Mandrake root and nightshade** can be found at three spots on the map, by Search, only from 00:00 to 00:59, once a
  day (`items.ts findReagent`).

This adds those targets to the camp as shortcuts, shown only where they mean something.

## Goals

- Up to three shortcuts on the camp's hours question: **Until Nightfall**, **Until Midnight**, **After Midnight**.
- Each one shown only where it applies, and the midnight gate ones only once the player has learnt the secret.
- Each shortcut wakes the party at its exact time, not merely within the hour.
- Where no shortcut applies, the camp is exactly today's.

## Non-goals

- **Classic** changes nothing: 1988's "For how many hours? (1-9)".
- **No Until Dawn**: the hours dial covers it.
- **No destinations shown**: reading the moons stays the player's.
- **No town shortcuts** (Wait, a bed). The midnight things in towns are a later idea: the man in Cove awake near
  midnight, the Resistance at the well at midnight, the skull key back each day.
- **No change** to the hours dial, the watch, ambushes, rests, food or the camp's field.

## Rules (Story and Modern)

Hole up & camp as today: on foot or on land, outdoors or in a dungeon. Then, if one or more shortcuts apply, a list
headed **Camp** in the play area: the shortcuts that apply, then **Hours…**. If none applies, there is no list, and
the camp goes straight to today's hours question.

| Line | Wakes at | Shown when |
|------|----------|------------|
| Until Nightfall | 20:00 | The party is **on or beside a gate site**, and it is 05:00–19:59 (the gate is down). |
| Until Midnight | 00:00 | Either **on or beside a gate site**, the secret **unlocked**, and the time is not 00:00–00:09; or **on or beside a reagent spot**, always, and the time is not 00:00–00:59. |
| After Midnight | 00:10 | The party is **on or beside a gate site**, the secret **unlocked**, and the time is not 00:10–04:59. |
| Hours… | — | Always, when the list shows. It opens today's question and dial, unchanged. |

- **On or beside:** the party's square or any of the eight around it.
- **A gate site:** a square where a moonstone lies buried on this map and level (the squares `frame.ts moongates`
  raises gates over). This includes moonstones the player has moved. It applies in the Underworld too, wherever a gate
  rises there.
- **A reagent spot:** one of the three squares `findReagent` reads from the game data: mandrake root at (182, 54) and
  (97, 165), nightshade at (44, 137), on the surface. The line follows the same rule Search uses.
- **Unlocked** (for the two midnight gate lines), by either of:
  1. **Lady Janell's line heard.** At the Lycaeum she says to enter a moongate at precisely midnight. It is already kept
     as a clue when heard (`placeClues.ts`, `clue:<id>`).
  2. **Having reached the Shrine of Spirituality.** New: kept as `shrine:6` in Fog.named when the party arrives by
     moongate, so it is saved with the game. A save from before this counts as having been there if Spirituality's
     quest has begun (`journal.ts questState`).
- **A shortcut may run past 23 hours** (the hours dial stops at 23): at a gate at 00:30, Until Midnight is 23 h 30 min
  away. It camps that long all the same, in one camp.

### What a shortcut does

- It camps for exactly the time to its target. Today's camp stops on the hour (5-minute steps, so it wakes between
  :00 and :04). A shortcut's camp stops at the target minute instead: 20:00, 00:00 or 00:10. Typed or dialled hours
  keep today's ending.
- **Then as today:** "Wilt thou set a watch?" where more than one is awake, the ambush roll each hour (an ambush ends
  the wait), the rest where six hours are slept and the last rest is far enough back.
- **On the gate:** a party camped on a gate site that wakes after nightfall is standing on a risen gate, and goes
  through it as 1988 does, as the next turn begins (`outdoors.ts`, `moongateTravel`). Found in the build: 1988 raises
  the gates only in the frame updates while it waits for a command, which come after that check, so the trip would
  wait for the party's next command, and that could spend the shrine's ten minutes. So a shortcut's camp raises the
  gates as it ends (`frame.ts moongates`). Typed or dialled hours are left as 1988 has them.
- **B on the list** cancels the camp, spending no turn, as B at the hours question does today.

## The display

The list fills the map's view, as the Commands list does, headed Camp. Each line shows its hours (rounded up: 13:37 to
20:00 shows "7h"). The foot of the list says what the line under the bar will be, in the hours dial's own words (`rest.ts
restOutcome`): Rest, Wait, or Wait (Just Rested). Found in the build: a word for each line did not fit the box beside
the hours.

```
Camp
Until Nightfall   7h
Until Midnight   11h
After Midnight   11h
Hours...

Rest
```

- Keyboard: the arrows and Enter. Controller: as every list. B (or Escape) backs out.
- The log keeps the line chosen ("Until Midnight") where 1988 printed the hours.

## Tests

- Each line shown or hidden by place (on, beside, two away), by time (each window's edges), and by unlock (neither,
  the clue, the shrine, an old save with the quest begun).
- No list where nothing applies: straight to the hours question.
- Classic: no list anywhere.
- Each shortcut wakes at its minute (from several start times, across midnight), and the rest/wait outcome matches.
- Reaching the Shrine of Spirituality by moongate records `shrine:6`, and it survives save and load.
- Camped on a gate site with Until Midnight: the party goes to the Shrine of Spirituality on waking.
- An ambush mid-wait ends it as today.
