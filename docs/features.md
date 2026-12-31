# What is new, in full

Everything of the 1988 game is here: the title and character creation,
the towns, Britannia and the Underworld, conversations and shops, combat
and all 48 spells, the first-person dungeons and their rooms, the shrines
and the Codex, Blackthorn, the Shadowlords, death and the end.

Everything below is new, and all of it is optional. The
[README](../README.md) gives the short version; this is the whole list.
The last section, [Under the hood](#under-the-hood-how-the-enhanced-interface-is-drawn),
describes how the Enhanced interface and the Remastered look are drawn.

- [Your game files](#your-game-files)
- [Looks and sound](#looks-and-sound)
- [Character creation](#character-creation)
- [Controls and menus](#controls-and-menus)
- [Conversation: what thou hast heard](#conversation-what-thou-hast-heard)
- [The party panel](#the-party-panel)
- [Magic](#magic)
- [Dungeons](#dungeons)
- [Difficulty and options](#difficulty-and-options)
- [Journal, map, help, tips and cheats](#journal-map-help-tips-and-cheats)
- [Fixes to the 1988 game](#fixes-to-the-1988-game)
- [Saving](#saving)
- [Under the hood](#under-the-hood-how-the-modern-look-is-drawn)

## Your game files

<img src="screens/game-files.jpg" alt="The first start: Scan for game files..., a drop zone for the folder, its files or a .zip, and Choose folder... and Choose files or .zip... buttons" width="640">

- **Scan for game files**: the first time the game starts it asks for the
  player's copy of MS-DOS Ultima V, and Scan for game files... looks for
  it. The desktop app looks beside itself, in the home folder, and where
  GOG and the Linux launchers install games (GOG Games, GOG Galaxy,
  `/Applications`, Heroic, Lutris and Wine), for a folder named like
  `u5`, `Ultima 5` or `Ultima V™.app` a few levels down; on macOS it keeps
  out of Desktop, Documents and Downloads, so the system asks nothing. The
  web game reads the site's `gamedata/index.json`, a list of the files'
  names in `gamedata/` beside the page, and fetches each: a copy put
  there by whoever hosts it ([Hosting it yourself](advanced.md#hosting-it-yourself)),
  or, on the dev server, which makes the index itself, the developer's
  own. A copy whose every file is one of the known
  releases' is installed at once and the game starts; a modified or
  incomplete copy is only named, for the player to drop or choose if they
  mean to. `?autoscan=true` on the address scans as the installer opens.
- **Dropping or choosing it**: the folder, its files or a `.zip` of them
  can be dropped on the page or chosen instead, a modded copy included
  (the game says what differs, and installs it when told to). On Android,
  Choose folder... opens the system's own folder picker, which needs no
  storage permission.
- **No copy yet?** The installer links to GOG's Ultima 4+5+6, which has
  it with Ultima IV and VI (in the desktop and Android apps, opened in
  the system's browser).
- **By controller**: the installer is a menu like the rest of the game.
  A highlight starts on Scan for game files... (Choose folder... on
  Android); the d-pad, the left stick, the arrows or W A S D move it, A,
  Enter or Space presses, and B or Escape backs out of the "Install
  anyway / Choose again" question. The gamepad is read only while the
  installer is up, so a Steam Deck in Game Mode or an Android handheld
  gets to the game without a mouse. (A browser lets a file picker open
  only from a key, click or tap, so there Choose files... wants Enter or
  a tap; Scan needs neither.)
- **Kept in the game's storage**: the files are copied in once and
  checked at every start; Remove game files (Manage Saves, on the title menu) forgets them, and
  the installer comes up on the next start.
- **Its own boot screen and Steam artwork**: while it loads, the game
  shows its key art (the ankh before three Shadowlords) at its own
  320 by 200. Added to Steam as a non-Steam game, the desktop app's
  first launch from that shortcut gives the library entry its cover,
  banner, hero and logo: copied into Steam's artwork folder for that
  shortcut, in the account that has it, never over artwork already there,
  once (a later launch does nothing, until an update brings new artwork:
  then the pictures still as the game put them are replaced, the player's
  own and any they have cleared left alone). The hero keeps its figures
  clear of the Steam Deck's status bar across its top. The boot screen
  and the library's pictures are drawn at the game's grain, pixel by
  pixel as its screen is: the boot screen and the hero the game's own 320
  pixels across, the capsules as coarse as their lettering lets them be,
  with the game's scanlines, one to a row of pixels (the logo, laid over
  the hero, without; the icon smooth). Steam shows them
  when it next starts. Anything in the way - no Steam, a folder it may not write - is
  passed over without a word.

## Looks and sound

- **Two interfaces**, chosen in Appearance (Interface). *Enhanced* (the
  default) is the port's own screen, at the ultima3 port's scale, with its
  conveniences: smooth motion, the combat aids, the full-screen dungeon
  and its map, carved signs, the compact panel. *Retro* is the 1988 PC
  release's screen and its square-by-square play. Settings from before
  carry over: the old Modern look is Enhanced, PC (1988) is Retro.
- **Music and Sound FX**, each chosen in Audio. Sound FX is *Match music*
  to begin with: the effects made for the music chosen.
  *Classical* (the default), *Electronic* and *Ambient* are each a
  soundtrack (below) and a suite of effects in its sound: an effect with
  a note in it is written once and played by each soundtrack's own
  instruments, so a fight won is the orchestra's in Classical and the
  synths' in Electronic. *Upgrade (2001)* is the Upgrade's MIDI with the
  PC speaker as the DOS game drove it - what the Upgrade's players heard.
  Or Sound FX names a suite, or the *PC speaker*, played whatever the
  music: the Upgrade's MIDI with the Classical effects, say.
  - The suites were tuned by ear to be easy to hear for hours: nothing
    shrill (the harpsichord, the lute and the shrine chants play their
    tunes two octaves below the DOS game's piercing pitch), and every
    effect checked against its soundtrack's music, no louder and no
    brighter than the rules allow (`web/tools/sfx/check.ts`). The effects
    a turn repeats are quiet and a little different each time, and the
    music is lowered under the long ones.
  - The magic is sound design rather than music, the same in all three:
    neither good nor ill, as a spell may heal or harm. A spell is air
    rushing up into a *sub bloom*, a deep swell of pressure; from the
    third circle a *chamber* rings in it, the resonances of a stone hall,
    stronger each circle; from the sixth, *whispers*, breath through a
    voice's vowels; and the eighth is all of it at once. The failed
    spell, magic undone, a summoning, the Sceptre, an artifact, the
    moongate, the healer's light and sleep are made of the same.
  - Where the DOS game was silent, or one sound served two things, the
    suites have their own: a torch lit, a ladder climbed up or down, a
    horse mounted and its hooves, a member's death (a man's voice and a
    woman's) and the party's, a fight begun, a cactus's prick, a fire
    field, a door opened, the guards called, an electric field, the
    Codex's voice, a monster's own blow and spell, and a soft tap on
    backing out of a menu. When the old man's apparition comes to a camp,
    it is to the opening of his castle's tune, Rule Britannia in F minor,
    ending in F major.
  - A waterfall is heard as water is, on and on: a soft roar with the
    babble of its bubbles under it, swelling and easing of its own accord
    and never on a beat, rising as the party comes near and louder the
    nearer, dying away as it goes; it never lowers the music, nor does a
    fountain.
- **A mixer**: **Audio** (on the Pause menu, and in Settings at the
  title) holds Music, Music level, Sound FX and Sound FX level, each level Off
  or 10% to 100%, dialled and heard as it turns. Settings from before
  carry over: the soundtrack chosen is the Music, its effects matched, music off is none,
  Sound FX off is none. The Pause menu, Audio and Settings pause the music
  where it is - it goes on from there after - but for the Music and Music
  level lines, where it plays while the bar is on them, each soundtrack heard
  as it is chosen; the menus' own clicks are heard as they are made.
- **Nine looks** (Appearance's Look), one choice for either interface,
  as the ultima3 port has its sets. A look is a machine's Ultima V as it
  was played: its tiles, its dungeon's first-person pictures and its
  screen's frame together.
  - *Remastered* (the default; Enhanced only): the 1988 game's own land,
    figures and furniture, taken from the player's own tiles as the game
    runs, lifted off their ground, toned to the Standard palette, and
    redrawn where the original was a blob (rubble, bones, a ship's rail),
    every person and creature with a fine dark line round them to be seen
    on busy ground. Paths and dirt edges keep the original's specks; the
    shores are drawn from the map on the EGA's grid, with a fringe of sand
    along every grass coast, lake and river bank. The towns and buildings
    are the Enhanced screen's own. Its dungeon is the PC's own pictures in
    the corridor's colours (below), and its frame the copper one, toned by
    where the party is.
  - *PC EGA*: the 1988 PC game exactly, from the player's own files: its
    tiles, each whole on black as the EGA drew them, with the party out in
    the world as 1988's single icon; its dungeon; its blue frame.
  - *PC CGA*: the 1988 PC game for a CGA card, in the CGA's cyan, magenta
    and white on black: the EGA's drawings recoloured by hand, tile by tile
    and picture by picture. The tiles come from the game's `TILES.4`
    (`npm run cga`), the dungeon from its `DNG1-3.4`, `ITEMS.4` and
    `MON0-7.4` (`npm run cga-dungeon`), every piece its own; both are
    shipped with the page, so no copy needs those files.
  - *Apple Color*: Ultima V's own Apple II tiles, all 512 of them, in the
    Apple II's six colours, each tile whole on black as the Apple drew
    it. The game was drawn for the Apple II first and its PC tiles after;
    the tiles come off the Apple version's Program disk (`npm run apple2`),
    the dungeon's walls and things off its Dungeon disk
    (`npm run apple2-dungeon`), each at the Apple's own size, and all are
    shipped with the page, so the PC game is all a player needs. Its disks
    have no pictures of the dungeon's wandering creatures: those, its two
    narrow doorways and one small thing are the PC's, recoloured in the
    Apple's colours.
  - *Apple //e* and *Apple //c*: the same on a monochrome monitor, each
    lit dot sharp and alone, green (the //e's) or white (the //c's).
  - *Sharp Shukumei* and *Sharp Senshi*: the Japanese Sharp X68000
    release's tiles (1990), named for the halves of its title, *Ultima V:
    Shukumei no Senshi* ("Warriors of Destiny") - Shukumei in gentler
    colours, Senshi in the X68000's own eight, as its disks have them. At
    twice the PC's detail, its people and creatures standing on the land
    as the X68000 drew them (`npm run x68k`, from the Ultima Codex's
    images of them), and its own dungeon, redrawn for it: rock caves, a
    timbered mine and grey brick, its things and creatures in colour, at
    twice the PC's size (`npm run x68k-dungeon`, from its first disk). It
    has no pictures of two narrow doorways: those are the PC's, recoloured
    in its colours.
  - *C64*: the Commodore 64 version's tiles, in its colours, each whole on
    black (`npm run c64`, from its first disk), and its dungeon's walls
    and things, light blue lines on black, at its own size
    (`npm run c64-dungeon`, from its second). Its wandering creatures are
    hardware sprites not yet decoded: those and its two narrow doorways
    are the PC's, recoloured.

  Every set is the PC's 512 tiles in the PC's order; the tiles page's
  *Every set, side by side* shows each tile in all eight, and the dungeon
  page each set's corridor. The water flows, the flames flicker and (in
  the Apple and PC CGA sets) the flags flap as the PC's do. Every look but
  Remastered has its machine's own flat frame, in either interface;
  Retro has every look but Remastered, which is drawn for the Enhanced
  screen alone - switching to Retro on Remastered asks first, then takes
  PC EGA, the look it is drawn from. Settings from before carry over: a
  player on the PC (1988) look keeps the tiles they had, and the old
  Outlines setting is gone, Remastered's figures always outlined.
- **Effects don't stop the game.** An effect plays and the game goes on,
  as the ultima3 port's do. The DOS game stood still as long as its
  speaker sounded (a first-circle spell held the view flashed for nearly
  two seconds); now a spell flashes for a tenth of a second, and a hit is
  that port's burst growing over the one struck, red for a blow or a
  missile and blue for magic. Only a sound that is itself the timing (a
  tune played note by note, the whirlpool, the earthquake) is waited out.
- **The party on foot** is drawn as its members, tinted by their state:
  out in Britannia and the Underworld, the first living member alone,
  walking (with every look but Remastered, 1988's single party icon);
  in a towne, a line of at most four on the squares the leader walked:
  the Avatar leading (or, where the Avatar is dead or asleep, the first
  awake), then up to three more who are awake, the poisoned chosen first,
  walking in party order. In the Enhanced interface the figures move at
  the pace of a 1988 XT, half that of Retro, which keeps an AT's.
- **The runes are read for you.** A sign, the runic speech, the sextant's
  reading and the rest are printed in runes, and after a second each rune
  gives way to its English, in a wave across what was printed; a key
  finishes it at once. Read again, the runes are runes again. A word said
  in runes reads blue if it is good (a mantra), red if it is evil (a
  dungeon's Word or name) and grey otherwise. A sign on a
  dungeon's wall is grooved in dark red into a bolted plate on
  the stone, rather than printed on 1988's white plate, and its English
  is cut in the Enhanced interface's own lettering, bold enough to read against
  the plate, half as large again
  as 1988 printed it, its lines broken between words where they would run
  off the wall. It stays in its runes until the party reads it - walking
  into it, or Read sign - then gives way to its English in the same wave,
  a key held against it letting it run on, and is runes again once the
  party has stepped away. Without the party's light, a sign is not seen.
  In the Retro interface a sign's runes are light on a black box a few
  pixels larger than they are all round (1988's were dark on a white
  plate, edge to edge), in the look's own light - the //e's green.
- **The story pages** (the introduction, the gypsy, the ending) are read a
  paragraph at a time, in the game's own lettering at a size meant for
  reading, their words still read from the player's files. Each paragraph
  is set a little lower on the page than the one before, so the eye walks
  down the page rather than going back to the top; one too long for the
  space is split evenly at its sentences, and a few long ones are broken
  where the telling turns. A page's first letter is dropped two lines in
  copper. Iolo's portrait holds still in the upper right through his
  tale, where 1988 moved it corner to corner, and the Shadowlord's bolt
  strikes Shamino as that sentence is read. Where a page's words will not
  go a paragraph at a time, they are set in one block in a book face
  instead. The Retro interface keeps 1988's pages as they were.
- **Music.** The DOS game had none; the Ultima V Upgrade (The Exodus
  Project, 2001) gave it the Apple II and Commodore 128 versions' songs as
  MIDI, and they play where the Upgrade plays them, read from its driver
  and patches (`web/src/game/music.ts`). Its sixteen tunes, and Ultima
  IV's Towns while the character is made (as the Ultima IV port plays it
  at the gypsy, from the Ultima IV Upgrade), come in four soundtracks,
  chosen in Audio (Music):
  - **Classical** (the default): the tunes arranged anew for a string
    orchestra, a full orchestra, a Renaissance consort, a Celtic band
    and a pedalled piano;
  - **Electronic**: analog synths, a drum machine and a synth piano -
    after the Stranger Things score, 80s New Order and The Cure, and
    Tron: Legacy;
  - **Ambient**: the same notes in soft synthesized voices - pads,
    glassy bells, mallets, a round bass, breathy winds
    (`web/src/audio/remaster.ts`; called Remastered in the code);
  - **Upgrade (2001)**: the Upgrade's General MIDI arrangements on
    sampled instruments, as a wavetable card played them (MuseScore
    General; called Original in the code).

  Electronic and Classical were chosen tune by tune and place by place
  (`web/src/audio/soundtracks.ts`): a tune heard over and over - the
  overworld, a fight, a town - has several arrangements, one picked at
  random each time it starts, never the one it played last, and gentler
  ones, eased where the ear is most sensitive; the title, a shrine and the
  two stories have their own; Britannia's change at dusk and dawn, by
  night darker; Blackthorn's castle is ominous. The two tunes heard once
  - the reunion and the proclamation - rest five seconds before they
  come round, and Joyous Reunion is rewritten from
  Lord British's own theme (the Upgrade's echoed the Wedding March). All
  are rendered to files before the game is built (`npm run music`:
  tools/music/), each a loop without a seam, set at one loudness, in
  48 kbps Opus; a tune is fetched the first time it plays and kept, and a
  change of tune crossfades. Where a file cannot be had, another of the
  tune's plays, then the Ambient's, then the Upgrade's. A tune not
  yet heard online is silent offline on the web (the apps carry them
  all); one rendered again is a new file, so a player never keeps the
  old.

## Character creation

<img src="screens/mirror.jpg" alt="The mirror in the bedroom: Appearance - figure, skin, hair, clothes and trim, each chosen left and right - with the Avatar shown large beside it and in the room below" width="640">

- **The name** starts as one of the port's own names, with the bar on
  "Suggest a name"; A rolls another. Type your own, or Continue with the
  one shown. Starting over when a game is saved warns that its Avatar, by
  name, is lost. The title's music plays on while the character is made,
  and its flames flicker behind the questions.
- **"How art thou addressed?"** Lady or Sir, where the original asked
  "Art thou Male or Female?". It only ever chose the words the Avatar is
  spoken to with (plus a death cue and the stats screen's symbol), so the
  question now says what it does. It is a box of its own: nothing is
  chosen until left or right is pressed, and B goes back to the name.
- **Make your own Avatar** (Enhanced interface, Remastered look): eleven
  figures (paladin - the Avatar as 1988 drew it, and the default - mage,
  bard, jester, shepherd, druid, tinker, knight, ranger, robes, fighter -
  the same set as the Ultima IV port, each made from your own copy's
  figures), eight skin tones, eight hair
  colours and twelve hues, white, grey and black for the clothes and their
  trim, chosen in the
  bedroom of the title's first scene before its mirror, which reflects
  you, and shown large above it, out in the world: a patch of Britannia
  grown behind the menu, the Avatar on its grass. Each colour can be
  left at its default. With a hair colour, the paladin's helm and the
  bard's hat become hair and the jester's hood becomes braids (the bells
  kept); without one the hood takes the clothes' hue. A Lady's mage has
  no beard, and the mage's staff takes the trim's colour with the belt.
  On Copy to clipboard the figure stands still, left and right choose
  which step of its walk, and A puts it on the clipboard as a PNG, clear
  behind it (where the browser allows it; otherwise the row says it
  cannot copy). B goes back to the address. Change it later at any
  mirror in a town or castle: look at it or walk into it (with more than
  the Avatar in the party, it asks whose reflection first). Other looks
  and the Retro interface draw the original Avatar
  and keep your choice for when you switch back. The people of Sosaria
  share one light brown skin in Remastered. With the Remastered look the
  title's scenes show the saved game's Avatar as made, waking
  in the first scene's bedroom where 1988 had a shepherd, the mirror
  giving it back.
- **The companions' looks** (Enhanced interface, Remastered look): each of the
  fourteen who may join has colours of their own, where 1988 drew every
  bard alike - the eight of Ultima IV in the colour of the virtue each
  stood for (Mariah's Honesty blue, Iolo's Compassion yellow, Geoffrey's
  Valour red, Jaana's Justice green, Julia's Sacrifice orange, Dupre's
  Honour purple, Shamino's Spirituality white, Katrina's Humility black),
  the six since by where they are found or who they are; and a skin tone
  each. The eight of Ultima IV begin in the figure of their class there,
  as in the Ultima IV port: Mariah the mage, Iolo the bard, Geoffrey the
  fighter, Jaana the druid, Julia the tinker, Dupre the paladin, Shamino
  the ranger, Katrina the shepherd; the six since in their trade's
  figure. Hair shows where the figure's head is bare (the mage's, the
  shepherd's); helms, hoods and hats are kept. They are drawn so in the
  party, in a fight, and where each waits in their town to join, and a
  woman who walks as a mage (Mariah) has no beard. At a mirror, choose one
  of the party to change their figure, skin, hair and colours, kept with
  the saved game: the figure may be any of the Avatar's eleven, or their
  trade's ("Trade's") - a fighter with a bow as a ranger, say. Their trade
  and sex stay theirs; only their look changes. The fighter's grey plate
  takes its colour as enamel would, the shield the trim's.
- **Thine Adventure**: Modern, Classic (as in 1988) or Story, the rules
  (see Difficulty and options), changed afterwards in Gameplay.
- **The gypsy's questions** are answered on the screen, in the game's own
  lettering: the question between the two braziers, on a dark panel above
  the Avatar, trailing off ("...dost thou...") where it runs on into its
  answers; each answer centred under its virtue's brazier, on as many lines
  as it needs; the d-pad walks the Avatar from between the bowls to one,
  its fire stirring and its answer turning white, and A (or Return, or Z)
  takes it. The Retro interface keeps 1988's pages and its A and B.

## Controls and menus

<img src="screens/command-menu.jpg" alt="The command menu framed low in the view beside a guard, the party in sight above it: Talk first, then Cast (Heal), Look, Cast, Use item, Ready, Stats and Mix reagents, an arrow saying it scrolls on to the rest" width="640">

- **Input**: Controller, how the game starts, reads the keyboard as a pad
  - W A S D or the arrows walk; Enter or Z is A; Space, Escape, X or B is
  B; Q, / or C is X; E, the full stop, V or Y is Y - and everything is
  reached through the menus, which take the same keys. Those keys are
  read by their place on the keyboard, not what it prints on them, so
  every layout has the same cluster under the left hand: on a French
  AZERTY keyboard Z Q S D walk and W is A (issue #98), and switching
  layouts mid-game changes nothing. The **Keyboard** setting (Gameplay,
  beside Input: Auto, QWERTY or AZERTY) names them as the keyboard prints
  them - in Help's keyboard page and the settings' notes - Auto asking the
  browser where it can say (Chrome, Edge, the desktop app; again whenever
  the window comes back) and using the US names where it cannot (Firefox,
  Safari, phones). Classic makes every command a letter again, as in
  1988, read as the keys print them. Words and names are typed as letters
  either way, and Y and N answer a yes-or-no question either way,
  whatever the layout.
  With no letters shown, the commands 1988 spelt for theirs read plainly:
  Climb (Klimb), Stats (Ztats), Pick lock (Jimmy), and Dismount, or
  Disembark from a ship (X-it); Classic keeps 1988's names. The lines that
  spend torches, gems and keys say how many the party has - Ignite torch
  (x3), View a gem (x5), Pick lock (x8) - in either; with none the line is
  greyed and says no count.

  ![The keyboard as a controller](controls.svg)

- **The d-pad, A and B are enough to play with**, as in the ultima3 port:
  A where the party stands opens the commands, B backs out, and a
  question is never a wait for a button the player must know of but a box
  to choose from: Yes and No; a shopkeeper's wares ("A...Ginseng") or the
  choices a question names in words ("Mutton, Ale or Rations?"), read back
  out of what was just said - a healer's arts with their prices ("Heal
  (55gp)", free with the Light at Minoc's), an apothecary's reagents and a
  guild's keys, gems and torches each with its card over the party while
  the bar is on it (how many held, a lot's size and price under that,
  then what it is for); a number dialled in a box, up and down by one
  and left and right by ten; up or down a ladder; the spells that are
  mixed; a Mix line under the reagents.
  Talk, Open and Pick lock from the menu ask no way where only one side
  of the party has someone or something to act on.
  "Which way?" and "Aim" stand on the border while a direction or the
  crosshair is wanted.
  On the world map and on foot in a town, two neighbouring ways held on
  the d-pad (up and right, say) go in turn at the Max input pace, as two arrow keys held
  do on a keyboard: a near diagonal, with no rocking the d-pad. On a
  ship, whose turn spends the move, they go two at a time - turn, then
  sail - on the d-pad and the keyboard alike, the arrows or (in
  Controller input) W, A, S and D. A controller lost - gone from the
  browser's list, as a pad that drops off Bluetooth does - lets go what
  it held, and a banner at the top says so ("Controller lost: reconnect
  it, or switch it off and on"), the game going on; once one is played
  again it says it is connected, and the press that brought it back
  counts. A pad that freezes with a way held while the browser still
  lists it cannot be told from a way truly held, so any key on the
  keyboard, or a tap or click, stops what the pad holds from repeating
  until it is let go and pressed again (a key in the same moment as a
  press on the pad, as Steam's controller layouts can send, is taken
  for that press).
- **A harpsichord has a keyboard.** Play (beside one, on any side) or
  walking into it opens nine keys in a box over the map: left and right
  move along them, A plays the key, B gets up, and the number keys 1-9
  play their keys too. Each note's number rises from its key and fades;
  the music pauses while the keyboard is up.
  Played through in Lord British's chamber, the tune closes the keyboard
  and the wall gives way. In 1988 the tune was printed in the Book of
  Lore; here, once Lord Kenneth of Greyhaven's lesson is in the journal,
  a gold dot marks the tune's next key at Lord British's harpsichord,
  until the way is open or the Sandalwood Box is had. Seated at a
  harpsichord, the number keys still play notes, as in 1988.

  <img src="screens/harpsichord.jpg" alt="The harpsichord's keyboard in a box over Lord British's chamber: nine keys, the one just played lit, its number rising from it, and a gold dot on the tune's next key" width="640">

- **Each button means one thing everywhere.** A (or Tab) opens a command
  menu with what is at hand first, and chooses; B passes or backs out -
  the answer "none" to any question - and a command backed out of spends
  no turn. Held at the command prompt (outside a fight), B passes again
  and again at the Max input pace, as Space held does - and so do the
  keys that are B in Controller input (Space, X, B); nowhere else does
  it repeat. X (Q or C on a keyboard; the keyboard's X is B) attacks: in a
  fight, with Snap attacks on, the foe marked in reach (LB and RB, or [
  and ], pick another); aboard
  a frigate it fires the broadside, and beside a castle's cannon, the
  cannon. Y casts, the spell list opening in a fight on the caster's last
  spell, and where words are typed it is the letter picker - in which X
  rubs out a letter and Y switches a name's case, its abc row under
  Space, a press down from it. At an aim the
  button that began it looses it, as A does. In a dungeon the right stick turns
  the party left or right where it stands. Start or Select (or the touch
  pad's pause button, or Escape at the command prompt) opens the Pause
  menu wherever the game waits, and the game carries on where it was. A
  press on a gamepad or the touch pad puts the game in controller mode,
  and a held button does not repeat into a second turn. Every connected
  controller is watched - a Steam Deck's own controls and an external
  pad, or a pad on a TV box beside its remote - and the one last played
  with is read, so it does not matter which one the system lists first,
  and a controller the system keeps listing after it has stopped
  answering, a button stuck down, holds nothing. Only the window with the
  focus reads the controller: with the game open in a browser and the
  desktop app at once, a press moves only the one in front.
- **The command menu** lists what the surroundings call for first, names
  the weapon in hand ("Attack (Bow)", or "Attack (no arrows)" for a bow
  with nothing to shoot) and leads with it when it reaches,
  dims what the party has not the means for - no mixture to cast, no
  torch, no gem, no key - and leaves out what has no meaning where it
  stands. The spells the moment calls for are each a line of it, cast
  without further asking where someone can: a heal while anyone is hurt,
  a cure while anyone is poisoned, a light in the dark. Search is offered,
  at the head of the menu, only when there is something still to be
  found beside the party or under its feet; it
  asks the way - the d-pad beside, A the party's own square, B none -
  and where something lies hidden underfoot (the Glass Sword in its ring
  of peaks), and nothing beside, searches there at once, unasked. Ignite torch leads when a
  dungeon is dark. What is someone else's, and costs
  karma to take, the menu names Steal: crops and a bite from a plate
  (Get), and Steal from chest for a chest in a town, castle, keep or
  dwelling (Open) - the same commands, the word alone telling the player.
  Aboard a frigate it leads with the sails - Hoist sails, or Furl sails
  while they are up (Yell) - then the ways off: Disembark with land
  beside the ship; at sea Launch skiff, counted ("(x2)") and greyed at
  none, and Take carpet where the party holds one, though there are
  skiffs. Under sail every way off is greyed, as X-it would only say
  "Under sail!".
  It is framed low in the view, as a conversation's choices are, so the
  party stays in sight above it, and scrolls eight lines at a time; in a
  fight it moves to the top when the one whose turn it is stands low on
  the field. The spells to cast, the items to use and Ready's list sit
  the same way. Any other list too long to show whole (a Pause menu
  list, a box's answers) has a grey arrow at its right on the row above
  its lines where there are more above, and on the row below where there
  are more below, so no line is cut for them.
  Get is offered for a thing lying where the party stands - a shard
  Blinked onto, the carpet left there - and A at its "Which way, or
  here?" takes it up from the marked square. Typed commands are
  unchanged.
- **Walking into a thing does what there is to do with it**, and
  "Blocked!" is left for walls and water: gold and other things lying
  about are taken, a corpse is searched, a chest is searched and then, at
  the next bump, opened - or, where the search found a trap, first
  unlocked with An Sanct if someone can cast it, else jimmied with a key,
  else opened as it stands; a badge in the chest's corner shows what the
  search said (a red "!" for a trap, a green tick for none, a blue tick
  once disarmed). In a town, where opening one costs karma, it is only
  looked at, as is a table laid with food. A barrel or footlocker is
  searched and then pushed, a bookshelf searched, a potted plant or
  cannon pushed, rocks and fences climbed (in a fight the rocks a fallen
  gargoyle leaves, on horseback or not), a wall with a nick looked at
  and then searched, the strange walls of a fight dissolved with the
  Sceptre, a door in a fight's room opened (a locked one jimmied, where
  there is a key), a wall with a nick in a fight's room searched (one a
  trigger raises - Wrong's trap), the wall that carries a room's trigger
  pushed (it opens a secret way), and a well, fountain, clock,
  sign (from either square of a shop's two) or mirror looked at. A
  mountain the grapple climbs, walked into on foot, asks "Confirm climb?"
  and is climbed at the next bump - into the same mountain, from the same
  square, that turn or the next - since a fall hurts (from mountains the party already stands on, it
  climbs on unasked); ridden, flown or
  sailed into, "Blocked" says why ("Blocked - dismount!", "Blocked - off
  the carpet!", "Blocked - go ashore!"). Those who fall climbing, and the
  poisoned at a turn's end, are hurt together under one flash and one hit,
  where 1988 flashed each in turn - and the game goes on as it plays, so
  the next step is taken at once. A bumped
  command is made by whoever suits it: a chest searched by the cleverest,
  jimmied by the most dexterous and opened by the hardiest. While foes are
  about (a monster within five squares, or in a fight one still standing),
  nothing lying about is taken, searched, opened or pushed at a bump, and
  the bump says so - "Cannot search with foes near!", or push, take, open -
  rather than "Blocked!", which a wall says; the commands themselves still
  do it. In a fight a body, and with the Story and Modern rules loot, is
  stepped over then. Push leads the command menu beside furniture that
  moves, or a room's trigger wall. On a fight's field a fallen member's
  body is drawn over loot, loot over a slain foe's corpse, and whoever
  stands there over all.
- **The log folds a move made again.** A step that prints what the step
  before it printed is counted on the line already there - "North (x6)",
  and under it "Blocked! (x6)" - instead of marching down the log; a turn
  passed again folds the same way, "Pass (x3)". A diagonal walk, two
  ways in turn, folds into a line for each: "North (x3)" over "East
  (x3)". A line too long to take
  its count is cut at its last whole word that fits ("Slow (x2)" for "Slow
  progress!"). Anything else said again is said again in full.
- **Someone in the way steps aside.** In a settlement, one of its
  people who wanders (not one posted, asleep, on the way somewhere,
  keeping away or hostile, nor a creature, a horse or a daemon), standing
  beside the party at two Passes in a row, takes one step at the second
  to a square not beside the party - within their usual wandering where
  they can, else just beyond it, and back of their own accord - or stays
  where there is nowhere to go. Under every rules setting: it changes
  nothing of the game but the waiting.
- **In a fight**, walking into a foe strikes it with everything that
  strikes - a spiked helm and each hand's weapon - without asking where:
  at that foe while it stands, then at the nearest foe the blow reaches.
  Walking into a friend strikes past them, at the first foe along that
  line a weapon reaches. Attack from the menu still asks each hand; X is
  Attack in a fight. A caster's last spell heads their menu, and Ztats
  spends no turn. A fight won is left by Leave combat, at the head of the
  menu, and B will not walk away from a field with treasure still on it.
- **Loot and Leave**, at the head of the menu, above Leave combat, once a fight is won: each chest is
  searched by the cleverest, a trapped one unlocked with An Sanct or else
  jimmied once by the most dexterous, and opened by someone a trap cannot
  kill; everything lying about is picked up, and the party leaves. A chest
  no one can open safely is left, and the party stays and says so. No turn
  is spent. However many chests there are, it is said once, together - who
  searched and opened them, a trap that went off, and one line of all that
  was taken ("Taken: 312 gold, 2 potions: Heal, Leather armour") - rather
  than each chest's lines scrolling past. It makes no sound of its own - no
  search's, cast's, broken key's or opening's, which together sounded as
  one jumble - but a trap's burst, once, where one went off, after the
  summary; then the party's Withdraw, heard out before the place's music
  comes back. Nor does An Sanct flash the view for each chest it opens:
  cast on chest after chest, the flashes came some ten a second.
- **Solo Mode**, in a fight's menu with a controller: the member whose
  turn it is becomes the only one who moves - 1988's active player, which
  the keyboard sets with 1-6 - for exploring a dungeon room or gathering
  its loot without waiting on the others' turns. The log says "Solo:"
  and the name, and no turn is spent. **Cancel Solo** takes its place in
  the menu while it is on. It ends by itself as soon as anything lands on
  anyone in the fight, member or foe - a blow that hurts, sleep, poison or
  a charm, the party's own spells as much as a foe's ("Solo off: Iolo is
  hit!", "...is asleep!") - so a foe behind a secret door or a ghost come
  back does not catch the party standing idle. The ground's harm never
  ends it (2026-12-18, from the Ultima IV port): lava, fire and poison
  fields, swamp, poison, traps and falls. Any change to Auto combat
  ends it too, and so does the fight's end. Once no foe stands, the solo
  member walking off the field - or up or down a room's ladder - takes
  the whole party with them by the same way, asleep or not, in a dungeon
  room too. It is a plain leave: whatever is still lying there stays
  (Loot and Leave takes it). While foes stand, the solo member walks off
  alone, Solo Mode ends, and the others must follow by the same exit, as
  in 1988.
- **A won fight with a foe back on the field** - a charmed creature
  broken free, the Chaos Sword's wielder turned - is not left as won:
  Leave combat, Loot and Leave, B and Solo Mode's walk-out wait until no
  foe stands again (1988 kept the victory, and let the party walk away
  past the foe).
- **Rations and reagents**, with a controller, are dialled: how many,
  the dial saying what one is (25 food; a lot of so many of a reagent),
  what the number on it costs of the gold there is, and for a reagent how
  many the party will hold - and going no higher than the party can pay
  for and carry. Classic input asks as 1988 did, a reagent one lot at a
  time.
- **Selling several at once** at an armoury, under every rule set: with
  three or more of a thing the dealer buys in the pack, the offer named
  is for each, and the dealer asks how many instead of Deal? - dialled
  with a controller (the dial saying what the number sells for and how
  many will be left), typed by keyboard. No more than the party holds, nor
  than the gold can take before 9999. Two or fewer are one at a time, as
  in 1988; ammunition and what has no price are still refused.
- **At an armoury**, with a controller, the party says first who is
  buying - each shown with what is in their hands and on their back - and
  the wares are a menu for them, each with its price: what they can carry
  and the party afford in white, what the party cannot afford in light
  grey, what they could not carry in dark grey, in that order. Beside the
  menu is what they have where the ware under the bar would go, "vs" the
  ware, and the numbers that matter - attack, defence, range, weight -
  each with the difference, green where the ware is better, red where it
  is worse, white where it is the same; and under them Too heavy, No
  ammo, 2 hands where a shield would go, and what a weapon brings or loses
  beyond its numbers - thrown, returns, magic, a sure hit, the rings' and
  the amulet's powers, the armour that counts in Doom, and the costs some
  carry (a sword that shatters, one that charms its wielder, one that does
  no harm) - green where the change is a gain, red where it is a cost, the
  costs said first. A Glass Sword has no numbers to weigh: its card says
  1 hit, 1 kill, 1 use, and one in hand is left out of the attack a ware
  is weighed against. A purchase may be readied on the spot, the bar on
  whoever it was bought for.
- **The cleverest of the party does the business** at every merchant:
  the prices are haggled by the highest intelligence of those awake, as
  1988's player arranged by making the cleverest the active member to buy
  and readying the goods on the others after. The merchant still speaks to
  the Avatar, as sir or milady, while the Avatar lives.
- **Thrud of Windemere gives the Jeweled Sword** with the Jewel Shield, as
  he says he will, for the Resistance's password: the DOS file has him hand
  over a crossbow instead, the sword's number written in decimal. Typed, the 1988 lettered
  list is as it was, with what each of the party has beside it.
- **The Jeweled Sword, the Ankh and the HMS Cape plans** (the port's): under
  the **Story and Modern rules** an arms dealer buys the Jeweled Sword - which
  hits every time and harms nothing, and which 1988's dealers would not take -
  as a sword at twice a Long Sword's price, and finding the Ankh in Cove is a
  good deed (3 to the Path's deeds, once). Under **every rule set** the HMS Cape
  plans are a toggle, as the pocket watch is: taken, they are held unrigged;
  Use, anywhere, rigs every ship for double speed - each move under sail half
  the time, the creatures about moving every other - and Use again takes them
  back to regular speed. 1988 took them already rigged, its Use (only aboard)
  changing nothing, and never undone; a saved game with them rigged stays so.
- **Camp, Sleep and Repair hull**: Hole up is named by what it does where
  the party is - Camp on foot outdoors and in a dungeon, Sleep in a bed
  in a towne, Repair hull on a ship - and Camp leads the menu when a camp
  would be a rest and someone is short of hit points or mana. A
  controller dials the hours, the box saying what they will be - Rest,
  Wait, or Wait (Just Rested) - and the hour they end at ("Until 5 PM",
  "Until midnight"). A bed rests as a camp does, where in 1988 it only
  passed the hours. A rest is taken at the hour it is earned - six hours
  slept, fourteen since the last - and the sleep goes on after it as a
  wait, so a long sleep broken off later keeps its rest (1988 gave it only
  at the end, and none to a sleep broken off). The old man comes to an
  outdoor camp that rested as the Rules have it (below): with the Story
  and Modern rules whenever a member has a level due, which he alone
  grants, and otherwise one time in four but not within two weeks of his
  last; with the Classic, one time in four, as in 1988. He heals the
  party when he comes, as in 1988: full hit points and magic, poison and
  sleep gone. Whoever's bed it is, coming to it while the party
  sleeps, throws the party out of it.
- **Camp shortcuts** (Story and Modern): outdoors, where the clock matters,
  a camp first offers a short list, Camp, of waits to the minute, each
  with its hours and whether it will be a rest, then Hours... for the
  question as ever. Until Nightfall (20:00) shows on or beside a moongate's
  site while its gate is down. Until Midnight shows there too, and After
  Midnight (00:10, when a gate turns from Felucca's destination to
  Trammel's), once the party knows a gate leads to the Shrine of
  Spirituality at midnight: Lady Janell at the Lycaeum has said so, or the
  party has been there. Until Midnight also shows on or beside the three
  spots where mandrake root and nightshade are gathered, always. A line is
  left out while its time is already here, and a party camped on a gate's
  site wakes to it risen and goes through. Anywhere else, and always with
  the Classic rules, the camp asks the hours as 1988 did.
- **Wait**, with a controller, in a towne off a bed: the hours dialled as
  for Sleep, passed standing and awake - no rest - the townsfolk going
  where the hours take them. Someone coming onto the party's square, or a
  guard or foe coming up beside it, ends the wait.
- **Pause**: Escape, either system button on a controller, or the touch
  pad's pause button holds the game - the music and everything sounding
  stop where they are, except a level being dialled, which is heard - and
  offers Auto combat, Party order (1988's New order: swap two companions,
  the Avatar always leading), Audio (the music and the sound effects), Gameplay, Settings,
  the help, the cheats, the tips, saving, and saving and leaving off. The
  journal and the map are in the command menu.
  With Auto Pause on, a window that loses focus while the game waits
  opens it too, as does sending the Android app to the background.
- **The title screen** has Settings too - the same lines of the look as
  in play, with Audio and Gameplay in it, there being no Pause menu there -
  and its questions (a new
  character over a saved game, the adventure's kind, Journey Onward with
  no game saved) are boxes of their own above its menu.

## Conversation: what thou hast heard

Ultima V asks the player to type: a keyword at a townsman, a mantra at a
shrine, a word of power at a dungeon's mouth. Picking letters out one at a
time is a poor way to hold a conversation, so a player on a controller is
offered instead the words they have learnt - kept as they were heard, in
conversation, on a sign or in a book, and only the words the game answers
to. A few are known from the start, as every Avatar knows them: Lord
British, the answer to who rightly rules Britannia and whom the party
serves (Greyson, Thorne - whose Mantra of Valor hangs on it - Landon and
Wartow); the opening story's Britannia, Blackthorn, the Shadowlords, the
Great Council, the Codex, the Abyss, Iolo and Shamino; and the eight
virtues the gypsy weighs as the Avatar is made. A townsman's menu shows the ones that townsman answers, what has not
been asked first and the name and the trade leading that: white if their
answer has never been heard, grey once it has - and white again where
more of it can be heard now than was: a question the party's karma has
since opened (Gruman's mantra of Honor), one a townsman asks only of an
Avatar they know, or a question asked before the word it listens for was
known (a password learnt since). A choice made - No to an offer, a name
kept back - stays grey. A keyword the townsman has
a word of their own for (Chamfort's LAND is Landon, Judge Dryden's PLEA
is pleading) is offered as that word, and not at all until it has been
heard - never as another that only begins the same way ("land",
"please"), which would ask after what the player has yet to learn. The
words a question listens for are offered the same way (Greyson's mantra
is Compassion, not "complex"), and a letter alone, a way of saying yes,
is left to Yes. Every keyword that matters can be reached from what is
heard and read, and every conversation finished - tested
(tests/dialogs.test.ts, tools/talk/reach.ts).

The same list is offered for the virtue and the mantra at a shrine, for a
word of power yelled at a dungeon's mouth, for the lore a barkeep sells,
for a wish dropped into a well, and for the answer to Blackthorn, who
demands a shrine's mantra. At a shrine the virtue and the mantras are
asked in a small box of two columns low in the view, the altar and the
Avatar kneeling there in sight above it, and the box is put away for a
second before each chant; the second and third chants are offered from
the word just chanted. A townsman's own question is answered Yes, No,
or with whatever it listens for that has been heard. A question that
listens for nothing in particular and is no yes-or-no - Camile's "how
art thou doing on this fine day?" - offers a few answers written for it
instead ("Well", "Poorly"), the townsman going on as they did to
anything typed. An either-or question - Stillwelt's "leave on thy own or
must I throw thee off the battlements?" - offers its two answers in place
of Yes, No and each word it listens for. One question is a
riddle - Lord Kenneth, teaching the harpsichord, asks for the next notes
of a tune that 1988 printed in the Book of Lore - and is answered from its
answer's own letters in four orders, a wrong one greying once tried. It is
easier than it was, and meant to be.

The Say and Answer menus sit at the foot of the view, framed as the
Yes and No box is, only as wide as their longest line and centred, with
no title: a row clear of the party, and of whoever it talks to where they
stand to the south (the list scrolls where it is longer than the room, a
grey arrow at its right where there are more lines above or below, as the
title menu has). Once everything a townsman answers has been heard (every
line grey), Take leave comes first, the bar on it.

<img src="screens/talk.jpg" alt="Talking to the busboy in Britain: his reply, &quot;I am the busboy.&quot;, in a framed box at the top of the view; the words to say framed at its foot, Dishes chosen, a grey arrow at its corner where more lie below; the party's words and the prompts in the log" width="640">

What the townsman says is shown across the top of the view (Appearance,
Dialog: Play, the default): in the same frame, only as big as its lines,
centred, and a row clear of them where they stand to the north (else of
the party's own row), so the party and they are in sight between the two
boxes. The log keeps the party's words and the prompts - 1988's "Your
interest?" once, then its colon alone before each word asked - as the
menu labelled it, ":Job", ":Busboy" - a word to a line, the log a list of
what was asked (the journal still reads the
talk whole). A speech
too long
for the room is shown a box at a time, and the scripts' own pauses wait
too, the story page's blinking arrow at its corner till a key. Dialog:
Log writes it all in the message log, as 1988 did, the menu as in Play.

A merchant's words are shown the same way - the arms dealer's, the
barkeep's, the healer's and the rest: what they say within their
quotation marks is the box's, put into sentences for its width (1988
broke its lines for the log's; a paragraph's end is a line's, so a short
question after a long speech is never paged apart from it), and the log
keeps the party's answers, echoed as the menus name them ("Mutton",
"Chain Mail") - not 1988's lines that only say who speaks ("Gwenneth
says,", "says Gwenneth."): a merchant yelling the party out ("OUT,
SLIME!") is heard instead, a shout of its own in the Standard sound set. The lettered lists of wares
are the menus' with a controller (each priced there) and the log's for a
keyboard picking by letter. The box shows as the party is asked something
and stays up while they answer - a sentence left open on a colon ("We
stock:") waiting for its question - a shop's long menus (the barkeep's
Lore) sit low in the view under it, and the parting word waits for a key.
Each quotation mark is read by what is either side of it, so where 1988
left a merchant's opening mark out (the shipwright's frigate and skiff,
and the question an armoury asks again when a choice is backed out of)
their words are still the box's, not the log's; and the two lines 1988
printed without their marks, the armoury's "Sold!" and an innkeeper's
"Thy friends will not leave thee!", are the box's too.

So are the words of those who speak to the party outside a conversation,
each box placed by the speaker: a guard's arrest ("Wilt thou come
quietly?", the answer in the log), "Begone, vermin!", the demand for
charity and the password asked of a Badge's bearer, a freed
prisoner's thanks, a frightened townsman's "Don't hurt me!", Smith's
"Nay!" to being ridden, a shrine guardian turning the party back, and
the old man at the camp, his blessing on each member and his word on
their karma. What only tells - "An apparition!", "Dost thou pay?", a
guard striking the party down - stays in the log, as do the shrines'
voices and the story's own scenes.

Nothing is typed at the Say menu, so a controller's player is never left
guessing at words: a word known from a guide is added in Cheats (Add word)
and offered from then on wherever it may be said. To swear at a townsman,
set Input to Classic and type it.

## The party panel

- **In the Enhanced interface** the party's box holds the party and, straight
  under it, food and gold, and the log below runs two lines longer. The
  date is on the map's bottom border - at sea with the wind, in a dungeon
  with the way the party faces. The lasting spell in force is named under
  the party with its turns left ("Protection 17"), and with none, the
  regalia worn ("Black Badge"), as 1988's one slot showed either; the
  regalia are on the box's top border too ("Crown"). The date is drawn
  again through a fight as anywhere. The Retro interface keeps the 1988
  screen.
- **Names take the colour of their state**: green poisoned, lavender
  asleep, pink charmed in a fight, grey dead, blue when the camp's
  apparition would grant a level. Hit points show as current over maximum
  ("5/240", the current yellow when low and red when nearly gone). The
  state's letter (P, S, D, C) appears on the frame where Appearance's Status
  letters asks for it; off by default, the colour telling.
- **The turn's marker** in a fight, the outline round the member whose
  turn it is, takes the same colour as their bar in the panel: their
  state's first, then their hit points' (yellow or red), else white. It
  flashes a dim white for a moment when their blow or shot misses, the
  attack seen to be made where only the log said so.
- **Experience** shows on the panel while the command menu's bar rests on
  Ztats: each member's experience over the next level's, thousands as k
  ("1.7k/3.2k"), blue where a level is due, which only camping brings.

## Magic

<img src="screens/magic.jpg" alt="Casting at the Lycaeum: the spells mixed, each with its count (Light x4 ... Protection x0, greyed), and the card for Light - its words, In Lor, the mixtures, its cost in mana, its circle and its reagent with the party's stock" width="640">

- **Magic at a glance.** With the menu's bar on a spell to cast or on Mix,
  and while the caster is chosen, the party panel shows each member's
  mana where the hit points are (a fighter's line grey). The spell lists
  count the mixtures made ("Heal x3"), and while one is open the panel
  shows the spell the bar is on: its words ("Mani"), the mixtures made,
  its cost in mana, its circle (grey where the caster - or, mixing,
  anyone of the party who casts - has not reached it), and its reagents
  with the party's stock of each - all read from the player's files.
  Resurrect's six reagents leave no room for the mixtures' line, which
  its label already counts. The list to cast puts what can be cast now
  first, then the rest greyed, each by circle; the list to mix keeps the
  game's order.
- **Mixing on a controller** is the spell and then how many, the spinner
  going no higher than the reagents make; the recipe is the game's own, so
  a mixture is never wrong. The keyboard mixes as in 1988, the reagents
  ticked by hand. A spell backed out of at its own question keeps its
  mixture and magic points, and so does one refused for too little mana
  (1988 spent the mixture all the same).

## Dungeons

- **The corridor** in the Remastered look is the PC game's own pictures,
  pixel for pixel, their stipple and dithers as 1988 drew them, recoloured
  and each pixel a sharp square block - the view shown in its square at
  exactly four times, in a black border, so that no dither's dots come out
  uneven. Each dungeon is told apart by the
  light in it - Deceit and Wrong cold and violet, Despise, Covetous and
  Shame green with damp, Destard and Doom red with what burns below - and
  Hythloth is its own red rock, no light laid on it. A door, a chest or a
  skeleton keeps its own colours; the wall round a skeleton or a fall of
  rock is the plain wall's, so that only it changes when it goes. Every
  other look draws its machine's own corridor (see Nine looks), in its
  colours and at its own size. A creature in a corridor is 1988's own
  picture of it, drawn anew for each distance and twitching and flapping
  as 1988's did, in the Remastered colours; on the maps it is its figure. In the dark, with no light carried, what
  gives a light of its own - a skeleton's eyes flashing red, a field's
  crackle - is all there is to see. A pit trap drops the party out of the view: it slides up
  and away over half a second, faster as it falls, black behind it,
  before the level below is drawn - the small view beside the whole-level
  map, inside its frame, when that is up.
- **The dungeon map**: the graph paper of old, showing the level's eight
  by eight grid of cells as far as the party has walked with a light (in
  the dark it shows only the cells round the party, felt for, and keeps
  none of them), with the mark of what each cell is and which way the
  party faces, and the level's creature where the party can see it (down
  a lit passage or round a corner beside it - never through rock or a
  closed door - or next to it in the dark, felt for). In the Enhanced interface it is
  drawn in the look's own tiles, edge to edge a pixel to a pixel:
  cobbled passages, the rock the wall (in the dungeon's light, with Remastered's tiles), ladders,
  chests, fountains (turning), doors and treasure on them, a pit the
  original's black box, and rubble the dungeon's own - bones, or a caved
  in passage. It sits under the party panel, five cells a side round the
  party, over the top nine rows of the log (six go on below); the Change
  View command (below Look) switches to the whole level, where the d-pad walks by the
  compass (a press the way of something to act on - a ladder, a chest, a
  fountain, the creature, rock to search - only turns to face it, and
  the next acts): the party in the middle and the level round it, moving
  with them. The levels are packed into a wrapping grid of eight by
  eight, but only two truly loop round (Shame's seventh, Doom's fifth):
  on the rest the map unrolls the passages from where the party stands,
  each cell drawn once where it really lies, and on those two the level
  repeats round the party as it goes on for ever. While the first-person
  view is the large one, Map shows the whole level the same way, just to
  look at, until A or B brings the view back; with the whole level the
  large one already, Map opens the maps' page, every level seen to step
  through. The Retro interface
  keeps its map over the first-person view - Off, in the Corner, or the
  Whole view, chosen in Appearance.

  <img src="screens/dungeon-map.jpg" alt="The first level of a dungeon in the Remastered look's own tiles: the party in a lit passage of purple stone, a ladder below them, with the corridor's first-person view beside the map under the party panel" width="640">

- **The menu names what is here or ahead**, its way already chosen: Klimb a
  ladder or a pit, Open or Jimmy a chest, Get its treasure, Drink at a
  fountain, Read the sign on the wall ahead, Attack the creature before
  the party, and Search where there is something it could find. Walking
  into a wall, rubble or a skeleton searches it (a hidden door is found
  so), and into the creature attacks it.

## Difficulty and options

- **Rules**, one setting in Gameplay, and Thine Adventure's question when
  a character is made: **Story**, **Modern** (how the game starts) or
  **Classic**. Classic is 1988's game as the Apple II has it - where the
  DOS game and the Apple II differ, the Apple II's design, as
  [Fixing the 1988 game](fixing-1988.md) tells. Modern eases it, and
  Story more. In full:

| | Story | Modern | Classic (1988, the Apple II) |
|---|---|---|---|
| **Poison** | Stops at 1 hit point | Stops at 1 hit point | Can kill |
| **Hunger** | Never hurts, nothing said; the food is eaten all the same | Stops at half the party's hit points | Can kill |
| **A kill's experience** | All of it to each of the living | Half of it, rounded up, to each of the living | All the striker's |
| **The last dagger, spear or throwing axe** | Kept back | Kept back | May be thrown away |
| **Arrows and quarrels carried** | 999, a purchase adding 99 | 999, a purchase adding 99 | 99, a purchase filling the quiver; more brought from the other rules kept, not added to, until shot down to 99 |
| **A bow or crossbow with no arrows or quarrels** | Readied all the same, and kept in hand | Readied all the same, and kept in hand | Cannot be readied; the last shot puts it away |
| **Added to armour before a blow's roll** | +10 while the party has food, +3 with none | +3 | +0, armour alone |
| **A gargoyle's, daemon's or dragon's blow** | Half its attack to all of it | Half its attack to all of it | 1 to its attack |
| **Any other creature's blow** | 1 to its attack | 1 to its attack | 1 to its attack |
| **A sleeper hit, and standing** | An even chance to wake | An even chance to wake | Sleeps on |
| **A sleeper, each turn** | Wakes 1 in 10 | Wakes 1 in 10 | Members 1 in 16, creatures 1 in 17 |
| **The charmed or possessed** | May throw it off each turn, on the roll that resisted it | May throw it off each turn | Held the fight through |
| **A daemon that possessed one of the party** | Cast out beside them when it ends: one gated in during the fight with 1 hit point, a blow from gone; one the fight began with weakened as with the Modern rules | Cast out beside them, weakened by how far the member's roll to throw it off came under its mark (2.5% of its hit points a point - the cleverer the member, the harder), or by a fifth when the possession ended otherwise | Gone with the possession |
| **A pass-out** (nobody unpossessed left standing, a Shadowlord slain or fled) | Frees the first possessed member | Frees the first | Frees every one |
| **A summoner gates in a daemon** | 1 turn in 8 | 1 turn in 8 | 1 turn in 32 |
| **Copies and summons a fight allows** (both sides together) | 6 | 12 | No bound |
| **Times a creature the fight began with may divide** (a copy one fewer) | 2 | 3 | No bound |
| **A graze divides a gargoyle or slime** | No | No | Yes |
| **The mimic's armour** | 3 | 3 | 8 |
| **A wounded corpser fleeing** | Gets away under the ground at once, unless the party rings it round with no way to the field's edge; ringed, it stays and fights | As Story | Digs only through grass, and buried at the last of it, out of reach, mends till it fights again |
| **A chest, or loot lying, in a fight** | Walked over, as a body is - by either side; walked into to be opened or taken once no foe stands | Walked over, as Story | In the way, until it is dealt with |
| **Auto combat and one of the party charmed against it** | Lets them be | Lets them be | Strikes them |
| **Fear and An Corp Xen on the party's own creatures** (summoned, or charmed to its side) | Passed over | Passed over | Put to flight with the foes, as in 1988 |
| **Sleepers when an ambushed camp's fight is left** | Wake | Wake | Sleep on (out in Britannia, till a towne, a spell or the next camp) |
| **The old man at an outdoor camp that rested** | Whenever a level is due; else 1 in 4, not within two weeks of his last | As Story | 1 in 4, every camp |
| **In Lor, or a Light scroll, with a longer light burning** | The longer kept | The longer kept | Cut down to its own (In Lor's 100 minutes, the scroll's 240), as in 1988 |
| **A potion** | What its colour says | What its colour says | 1 in 16 the sleep potion, whatever its colour, and 1 in 16 any of the eight, as in 1988 - said in the log ("The potion was not what it seemed!") |

The same under all three: armour worn counts (the DOS game's armour did
nothing); a creature's blow is rolled, never its whole attack every time;
resisting a charm is intelligence against intelligence; Negate Magic and
the Crown stop a creature's magic; the sleep potion, the Glass Sword and
the regalia work as they should; and the random numbers are random. Every
other hurt in the game kills as it always did.

- **Items in a useful order.** With the Story and Modern rules, Use's list
  and Ztats' Items page lead with the things carried to be used - magic
  carpet, spyglass, sextant, pocket watch, torches (Use's list alone), Skull Keys - then the quest's
  (the regalia, the Black Badge, the plans, the box, the shards and the
  moonstones), then potions and scrolls, which can run long. On a
  controller, what would do nothing where the party stands is greyed below
  the rest, in a fight as anywhere. In a fight Use leaves out what can
  never work there (the carpet, spyglass, sextant, pocket watch, torches,
  moonstones, shards, box, Amulet and Black Badge; Wind change, View and
  Resurrect scrolls; Awaken and See all potions) and keeps what might
  given the party's state. Ztats, and Use out of a fight, list
  everything. Classic keeps 1988's order, scrolls first, the greyed where
  they fall, and lists everything in a fight.
- **The pocket watch worn.** Use on the pocket watch tells the time and
  puts it on, or takes it off. Worn, the time shows where the date is (the
  bottom line, or the party panel in the 1988 interface), kept up as the
  minutes pass. With the watch held, the command menu's bar on Use item
  shows the other: the time where the date is, or the date to one wearing
  it. Saves keep it worn. All three rule sets.
- **Torches readied.** Use's list has the party's torches, after the
  pocket watch, and Use on them readies them or puts them away
  ("Torches x4 (readied)"). Readied, a torch is lit at the party's turn
  whenever it is in the dark with nothing alight - "Ignite torch!" said
  as the command says it: in a dungeon whenever no torch or light spell
  burns; out of doors, in the Underworld or in a towne once the night has
  shrunk the light to the squares about the party alone (by 19:50, till
  the dawn), never while the dusk is still drawing in, so there is time
  to camp first. With none left the party is told ("None owned!") once
  and the torches are readied no more. Ignite torch lights one by hand as
  ever. Saves keep them readied. All three rule sets.
- **Ready makes room.** Readying an armament puts back what is in its
  way, and - where the member could still not carry it - the other hand's
  weapon or shield too, never the armour or helm. The log says what moved:
  "Glass Sword equipped. Large Shield unequipped."
- **Switch Weapon** (a fight's command menu; W on the keyboard): a member
  takes up the other of the melee and the ranged arms they last held - the
  magic axe, a sling, bow, crossbow, magic bow or flask of oil is ranged,
  every other weapon melee, one to throw among them - and from no weapon at all (bare
  hands, a shield alone, a bow with no arrows) their melee arms. While the
  bar is on it, the panel shows the arms it would take up, as Ready shows
  an armament. Where what was held is gone, what is left is taken up and
  the rest chosen, and it says why: "No arrows - Crossbow!". The choice goes
  by the member's style - two weapons, weapon and shield, or both hands to
  one - as their starting arms show it (Iolo's two blades, Shamino's sword
  and shield), or their class where those leave a hand empty (a bard's two
  weapons, anyone else's weapon and shield; the Avatar weapon and shield),
  or the melee arms the player last readied by hand: the most damage, then
  the most defence, then the lightest. Ranged goes the magic axe (with the
  shield, for a member who fights with one), magic bow, crossbow, bow,
  sling, then oil, as there is ammunition: a Mystic Sword swaps with the
  magic axe, not a sling picked up on the way (discussion #95). With a
  foe beside, auto combat keeps the magic axe in hand, since nothing
  interrupts it as a foe does a bow. Never the glass sword, the
  Chaos sword, or the jewelled sword and shield, which do nothing in a
  fight. With nothing to take up it says so, and no turn is spent.
- **Thrown weapons**: the Classic rules leave a hurled dagger, spear or
  throwing axe where it lands, as the original does; the Story and Modern
  keep back the party's last one. Arrows, quarrels and oil are spent
  either way, and the last flask of oil says so as it leaves the hand
  empty. At
  a neighbour, across a corner too, a dagger, spear or throwing axe
  strikes from the hand: the same roll and the same blow, but nothing
  flies, and a miss strikes nobody beside the foe (1988 threw it there
  too). Flaming oil is thrown, to burn. A bow, crossbow or thrown weapon
  is named in the fight with what is left - "Bow x23:", "Spear x2:" (the
  one in hand and the spares) - and the last arrow or quarrel says so.
  With the Modern and Story rules a bow or crossbow is readied with no
  arrows or quarrels, and stays in hand when the last is shot: Attack
  then says "No arrows!" and the turn is not spent, and it shoots again
  once more are bought. With the Classic rules, as in 1988, it cannot be
  readied without them, and the last puts every bow or crossbow away.

  <img src="screens/combat.jpg" alt="A fight in the open against orcs: Iolo fires, the log reading &quot;Crossbow x60:&quot; then &quot;Orc barely wounded!&quot;, and Mariah's turn, marked on the field and in the party panel" width="640">

- **Clone** (In Quas Xen) starts its crosshair on the nearest friend - a
  copy is to fight for the party, and one of a foe would fight against it.
- **Snap attacks** (named Auto aim once), on to begin with: X in a fight
  (Q or C on a keyboard), and walking into a foe,
  strike without the crosshair - each weapon at the foe walked into, or
  for X the snap target, else the nearest foe it reaches. The snap target
  is the foe the first hand that reaches one would strike: the one the
  member last struck or chose while it is still in reach, else the
  nearest, the weaker of two as near. A foe hidden in a room's dark (walled
  off until a trigger opens it) is never chosen for the player, but one
  aimed at there by hand - with Attack, or a spell at one foe (Flam Por,
  Corp Por, a field, An Ex Xen, Bet Rel Xen) - stays the snap target, and
  where the next aim starts, until LB/RB step off it. With **Snap targets** on (Gameplay;
  on to begin with) it is marked on the member's turn - the crosshair's
  four arrows, small, round the foe - only when an X would strike it. LB
  and RB (or [ and ]) step it to the next foe in reach or the one before,
  the nearest first and round from the last to the first, spending no
  turn; at an aim, by hand or a spell's, they jump the crosshair the same
  way from target to target in range - a foe, or for a spell for a friend
  (Clone) the party's side - with nothing remembered. A shot or a throw that misses flies on to a
  square beside its foe and strikes whoever is there, friend or foe (as in
  1988), so X passes over a foe with one of the party's side beside it
  (a dagger, spear or axe at a neighbour, struck from the hand, strays
  nowhere, and reaches a foe over a wall or tree as aiming by hand does);
  where every foe in reach has, X shoots at one press, the friends a miss
  might strike marked beforehand with a red badge (Snap targets on). Off,
  every blow is aimed by hand.
  A creature summoned or charmed to the party's side snaps as a member
  does, its snap target marked and stepped through the same way: a
  neighbour for its bite or claws, and for what it throws, spits or
  breathes (a daemon's fire, a python's spit) a foe within its own reach
  along a clear line, a foe with a friend beside it passed over as for a
  shot. Aimed by hand, its crosshair goes as far as that reach and no further.
- **Auto combat** (Gameplay, and a fight's own menu): Off, Allies or All, a press turning it on
  through them. *All* plays the party, and the creatures summoned or
  charmed to its side, until it is turned off (below) or hands the fight
  back. *Allies* plays all of them
  but the Avatar, whom the player plays: keys are the player's then, and
  one pressed in an ally's turn is let go; once the field is won the allies pass, and the Avatar leaves it
  (Leave combat, Loot and Leave, a room's exit) - or, with the Avatar
  fallen, asleep or charmed, the allies leave it as All does. All loots a
  won field as Loot and Leave does - each chest made safe and opened by
  whoever does it best, everything lying about picked up - and leaves it;
  a chest that cannot be opened without risking a life is left for the
  player, "(treasure lies here)". While it
  plays a turn, in either, "Auto" stands in the middle of the map's top
  border, over the sun and moons a fight out of doors shows there;
  Start, Select or Escape opens the Pause menu, whose Gameplay has Auto combat to
  turn off or change; B twice in quick succession turns it off ("Auto
  combat off"); and every other button pressed is let go, so none is left
  over to act in a turn of the player's. A turn it plays is quiet in the
  log: no arms named, nothing for a step or a Pass, and for the rest only
  whose turn it is ("Iolo:") before what they do. A torch and a light
  spell keep their time through any fight, in the field or a dungeon
  room; and a torch is held while a light spell lasts, burning only once
  the spell is spent (in 1988 the two burned down together). One of the party charmed against it is a foe to
  strike with the Classic rules, as in 1988; with the Story or Modern it is
  let alone, auto combat fighting the creatures and waiting while the charm
  wears off - never a blow at the charmed Avatar; but where the one who
  charmed them stands unseen (a Shadow Lord that disappears holds its
  charm, and the charmed strike on), the fight is handed back to the
  player. A member climbs the rocks
  a fallen gargoyle leaves where they lie on the way to a foe. A member
  Switches Weapon to their ranged arms when no foe is within reach or three
  squares - never of itself to the party's flasks of oil - and back to
  melee with a foe beside them or the last arrow loosed (with no melee
  arms to take up, the fight is handed back); it strikes only
  where Attack would reach a foe, a shot or a throw along a clear line -
  and with the hand Attack asks first, where none reaches a creature (a
  spiked helm swung before the axe at a charmed friend), else it closes
  in. Fights it goes nowhere in for fifteen rounds - no foe hurt or down
  in all that time, counted round by round so a full party is given as
  long as one alone, and a blow counted though more foes have come since
  (a daemon gated in, a copy split off, a foe back from vanishing) - are
  handed back, and so is a dungeon room once its foes are beaten (its exit
  the player's to choose); a room whose foes have all vanished is not
  taken for won, the turn passed till they come again. Each hand-back
  says why, in brackets in the message pane: "(Auto: no progress)",
  "(Auto: room won)", "(Auto: nothing to shoot)", "(Auto: can't aim)" or
  "(Auto: foe unseen)" (discussion #97). All or Allies is held for the
  rest of that fight alone, there again for the next - or at once,
  changed in the Pause menu. It never
  walks one of the party off the field while foes stand: a member hemmed
  in at its edge passes rather than step out of the fight. A member
  sharing a square with a foe - an invisible ghost or buried corpser
  walked onto and come back there, as in 1988, or a swarm set down
  together - steps off it and strikes from beside, never aiming at its
  own square.
- **Quick fights** (Gameplay, off by default): an ordinary fight with
  wandering monsters - walked into, or come at the party - out in
  Britannia or the Underworld, or in a dungeon's corridor, is fought for
  the player at once. The game is copied, unseen, and the fight played
  out there by auto combat as All plays it, Loot and Leave at its end;
  where the party won - no foe left on the field (one that ran counts),
  no one fallen, no one brought below a quarter of their hit points by
  it, auto combat never handing it back - that result is kept. A
  living member's blow is heard, chosen at random - the swing, or the
  shot of a bow, sling or thrown arm - and its landing, and the creature
  flashes white, red and white where it stood and is gone - in a
  dungeon's corridor its picture in the view ahead; the message pane says
  so:
  "Quick fight: 4 orcs.", the XP earned, what Loot and Leave took, and
  the arrows, quarrels or thrown arms used. Its time, its arrows and its
  wounds are the fight's own: nothing is skipped. Poison is no bar, and
  a chest auto combat would not open is left. Otherwise the copy is
  thrown away and the fight begins on the combat screen as ever. Never
  for a fight the player chose with Attack, a set piece (the trolls'
  toll, a Shadowlord), a towne, castle or dwelling, a dungeon room, or a
  fight at sea, aboard ship or with pirates. Each time the Avatar rises
  a level with it Off, a tip says where it is: "Tip: Turn on Quick
  fights in Gameplay to defeat weak monsters at once!"
- **The settings** are laid out as the Ultima IV port lays them out (2026-12-26): the Pause menu's Audio, Gameplay,
  Appearance, System and Manage Saves, and at the title Settings - Audio, Gameplay, Appearance and System, the chosen
  character's settings as ever - with Manage Saves beside it. In each list, each setting says what it does at the foot
  while the bar is on it.
- **Gameplay** (Pause menu, and Settings at the title): the rules, Auto combat, Quick fights (weak wandering monsters
  fought for the player at once: see Auto combat), Snap attacks and Snap targets (small arrows round the foe X would
  strike).

  <img src="screens/gameplay.jpg" alt="The Gameplay menu, the bar on Rules: Modern and its note at the foot - Poison, hunger never kill; XP shared; fights eased; a deeper Path." width="640">

- **Appearance** (Pause menu below Gameplay, and Settings at the title): the **Interface** (Enhanced or Retro), the
  **Look** (its tiles, dungeon and frame), status letters, the **Font**, the dialog (a townsman's words in the view or in the log), the **Shader**, Smooth motion (the Enhanced interface's, on to begin with: the
  map slides under the party and whoever walks glides to the next square - in towns, out of doors, in a fight and on
  the dungeon's whole-level map - the game itself still moving a square at a time) and the dungeon map (Retro's).
  The Font is any of four, in either interface: **SixtyFour**, the Enhanced interface's own; **Legible**, Atkinson Hyperlegible Mono, made to be easy to read, in its ExtraBold;
  **Dyslexic**, OpenDyslexic Mono, for dyslexic readers; and **DOS**, the 1988 game's own 8-by-8 letters. Legible
  and Dyslexic set the story pages too, in either interface; SixtyFour and DOS leave them in their period faces. A
  player already in the Retro interface begins on DOS.
  The machines' looks letter in their machines' colours (2026-12-26, from the Ultima IV port): the text, the moons, the
  menus and a fight's marks in the Apple's colours, the //e's green or the //c's white monitor, the CGA's four (its
  white a light grey) or the nearest of the C64's sixteen, a greyed line at half the look's white; PC EGA, Remastered
  and the two Sharp looks keep the EGA's own. The frame's caps and printed corners take the look's colours with them.
  The **Shader** (2026-12-26, Ultima IV's v1.0.18, from Ultima III's port) lays the look of an old screen over the
  whole game: Off, Scanlines, or a shader run on the GPU - Hyllian CRT, CRT, Aperture grille, Soft glow or Sameboy
  LCD. Each look starts with its own (`web/src/game/lookShaders.ts`): Hyllian CRT for PC EGA and Apple Color, Sameboy
  LCD for PC CGA, Aperture grille for Remastered, Apple //e, Apple //c, the two Sharp looks and C64. Changing the look
  brings its shader, and another can be chosen after, under any look; it is one setting for both interfaces, in place
  of a Scanlines setting for each. A player from before it goes on seeing what their Scanlines showed until they
  change the shader or the look. The shaders (`web/src/shaders`, shared with the Ultima III and IV ports) run on
  WebGL2, on a canvas over the game's, drawn only when the game draws; where WebGL2 is not to be had, the plain
  scanlines stand in and the line offers only those and Off. Hyllian CRT and Sameboy LCD read the picture one row of
  the art at a time, so under those two SixtyFour is set without its gaps (`Sixtyfour-Solid.ttf`), each of its pixels
  on one of the art's, and the Legible and Dyslexic fonts, the runes and the story's words are drawn over the shader.
- **System** (Pause menu, and Settings at the title): input and the Keyboard (how Controller input's keys are named:
  Auto, QWERTY or AZERTY, #98), Max input (how fast a held key, button or direction repeats - Very slow, Slow, Medium
  or Fast, the same on a keyboard, a gamepad and the touch pad, and only while the game is waiting, so no steps pile up
  to walk on after the key is let go; a fight beginning or ending, a place or level entered or left, or a moongate stops
  a held key until it is pressed again), Auto Pause, and Battery saver (off to begin with: on, the map stops moving a
  minute after the last press, until the next, and the screen is drawn and a gamepad read only when there is something
  to show or a pad to read - for a phone left with the game open).
- **Manage Saves** (Pause menu): Load a save, the export and import of the saved game, and the edition. At the title,
  Manage Saves holds Load save, Export and Import, Delete Character and Remove game files, and the edition too.

## Journal, map, help, tips and cheats

- **The journal**, which says "Journal updated" when it takes something
  down: how the quest stands, a line for each part with its count - shrine
  quests done (each shrine's line saying how its quest stands - ordained,
  answered or done - and its hint what it wants next: the Codex, or the
  shrine again), dungeons unsealed, the Places done (below), the shards found (each by its
  principle: held, used on its Shadowlord, or still lost), Shadowlords slain, the Passwords (the Resistance's and Blackthorn's, each on its
  line once heard; until then "Mystery...", whose it is unsaid), the Equipment (Lord British's Crown,
  Amulet and Sceptre among it, each set against what is held of it: a count, the moonstones and the moongates
  stepped through of eight, or held), the **Treasures** (optional, and said so: the sixteen hidden finds that are one
  of a kind - the six Mystic Armours and six Mystic Swords, the HMS Cape plans, the Sword of Chaos, the Jeweled Sword
  and the Ankh - each "Mystery..." until searched out, then what it does, the Mystic arms counted of six; Y where it
  lies), and the Companions who may join - each opening onto a line for each.
  **The Path** says how far the party walks the path of the Avatar - the
  saved game's karma, which the game never names - as a word, never the
  number, in 1988's own words for it: Strayed, Misguided, Seeker, Wise
  (where a new Avatar begins) and Enlightened. Each tier ends where the game
  changes: Gruman of Trinsic tells Honor's mantra from Seeker, Annon of
  Britain Despise's Word from Wise, and a healer raises the dead without
  their losing experience only for the Enlightened. Its card says what the
  tier means; Y, how the Path is walked and strayed from.
  Under the **Modern and Story rules** The Path reads a karma of the port's
  own, kept beside 1988's (which goes on as it was, and is the one the
  Classic rules read): four pools - in word, in deed, in battle, in the
  quest - each 0-99, A on The Path showing each by its word and its card the
  virtue shown most there. Choices in conversation count once each (the
  dilemmas growing the virtue chosen - "Art thou afraid?" yes for Honesty, no
  for Valor), deeds again and again (alms, prisoners freed, theft, harm),
  battle by fights won and fled; the whole weighs words and deeds most,
  battle least, and the weakest of them holds it back. The quest is the
  journey: from nothing at a new game to about 99 at its end, by its
  milestones - Untried, Wayfarer, Proven, Champion, Legend - adding up to 10
  to the whole. Nothing of it is said: where a deed moved it, the game's own
  words for the deed are tinted in the log, faintly blue for a rise and
  faintly red for a fall (the Enhanced interface only). The design is
  docs/superpowers/specs/2026-10-17-modern-karma-design.md.

  <img src="screens/journal-path.jpg" alt="The journal's The Path: in word, in deed and in battle Wise, in the quest Untried, with the card for In word over the party" width="640">

  **Places** (after the Ultima III port's Towns) opens onto the townes, the castles and villages, the keeps, and the
  lighthouses and huts, each kind with how many of its places are done: a place is "Mystery..." until it is seen on
  the map or someone names it, then what the map calls it ("Towne?", "Keep?") until it is named, then, once the party
  has been in, its clues heard of all ("Britain 3/7"), A on it the clues heard there, Y where it lies and who there still has a clue to tell. A place's clues are read from the
  player's own TLK files: every line its townsfolk can say that names a quest thing, as the clues below are kept,
  counting only what is told, never a question that asks - a secret told outright too, a mantra or a Word of Power
  said plainly ("SUMM is the chant that thou dost seek!") or backwards, as Goeth of Jhelom says it, and what the game
  says where a question would be, when it tells (Chamfort's password, Lady Tessa's Amulet); one is heard when it is
  spoken. A line never heard from someone gone from the place - joined the party, or slain - is no longer counted,
  so the place can still be done with. A dungeon too is "Mystery..." until
  its mouth is seen, its name or its Word heard, or the party has been in.
  The quest's own things - the Crown, Amulet and Sceptre, the magic carpet,
  skull keys, Black Badge and the moongates - are each "Mystery...?" until someone speaks
  of it or the party holds it, and a companion the party has not met goes
  by their calling ("Mage...?") until talked to or named; Y still gives
  the hint. The line under the bar
  that has something to say shows it over the party, as a card: a shrine
  or a dungeon what the party knows of it ("A mystery..." until something
  is, then found - seen on the map - its mantra or Word once heard, and how
  its quest stands or whether it is unsealed); a Shadowlord its name, once
  heard (on its line too, until it is slain), and whether it is at large or
  slain; a piece of equipment what it is for; a companion
  their calling and where they are; the Shrines that the Avatar is drawn
  to them. A line with a hint says "Y: Hint" at the card's foot, and Y
  gives it:
  where the place is and who knows what it wants, never the mantra or the
  Word itself - in the log, or, too long to read there (the Crown's hunt,
  the way to Doom), in a reader of its own. A line that names a place - a
  shrine, a dungeon, a towne, castle, keep, lighthouse or hut, once it is
  no mystery - says "X: View" there too, and X (Q or C on a keyboard read
  as a pad, X with Classic input) opens the map on it: chosen and named,
  on Britannia or the Underworld as its entrance lies (Doom below), and
  marked though the party has only heard of it; closing the map comes back
  to the journal on the same line. And the clues townsfolk gave,
  kept with the saved game: each answer that names a quest thing (a
  mantra, a Word of Power, a shard, a Shadowlord, the regalia...) kept
  whole, once, with who said it, where and when (a Shadowlord's name a clue
  too, said without the word Shadowlord) - at most 200, the oldest
  giving way - and read by topic: Mantras, Words of Power, Shadowlords,
  Shards, Lord British, the Codex, the Resistance, the Underworld and
  Doom, and Other, each with its count and a page of its own, the newest
  first. What the party itself typed is never a clue. Someone found asleep
  is not noted: the log says when they wake ("The sleeper awakens at 5
  PM."), so the party can Wait for them there and then - or, their hour
  come and they not yet out of bed, "The sleeper stirs.". A clue about things the quest is done with -
  its virtue's quest complete, its dungeon unsealed, its Shadowlord slain,
  its shard or regalia held - is greyed and put after the rest, and
  counted apart ("Mantras 1/3": one still to act on, of three).
- **The map**: the map the party set out with - Britannia's coasts drawn in
  ink on paper from the player's own BRIT.DAT, the places the mapmaker knew
  marked in brown (as the cloth map in the box: its towns, castles, keeps,
  villages, lighthouses, shrines and moongates, but no hut or dungeon until
  the party finds it or hears it named - a dungeon by its Word of Power too,
  as the journal counts it - drawn in the same brown, in the Underworld as
  well, until the party sees it), and the cloth map's names for the land - its seas,
  bays, isles, forests and plains, as its runes read - each a cross where
  the runes are written; with what the party has seen for itself painted
  over it. It fills the screen, a quarter of the world across its shorter
  side at twice the size, joined across the edges as the world wraps, and
  opens on the party:
  where it stands blinks (on the place it is inside, where it is in one),
  a mark of its own named by the Avatar. The d-pad steps between the
  party and every place marked, the map sliding to centre each; Y comes
  back to the party, and a drag moves the map about. A legend over the
  lower right corner, its box made to the name, names the place chosen - by what it looks like ("Towne?", "Keep?") until the
  party has been inside or heard someone name it; a dungeon is heard named
  only with the word dungeon, a hut with its keeper, a shrine with its
  virtue. The Underworld has no drawn map and is dark until walked. A
  picture of the cloth map a player puts beside the page (as `U5map.jpg`;
  none is shipped) is one of the maps too. A moongate the party has ridden
  says where it led, by what the map calls that place. Inside a town, keep
  or castle the map opens on that level; in a dungeon, on that level's
  grid of cells - where the party stands blinking on a town's, steady on
  a dungeon's. A basement (Yew's, through the fireplace, Lord British's,
  Blackthorn's, Doom's) is mapped as the party has seen it, like any
  other level. Up and down on the d-pad step through the place's other
  levels the party has seen, higher and deeper. On Britannia or the
  Underworld, A on a town, keep, castle, hut or dungeon the party has
  been in opens its map, as the ultima3 port's does: on a town's first
  level, a dungeon's highest level seen - its deepest, opened from the
  Underworld - up and down stepping through the levels seen, and B back
  to the world. Up from a place's top level goes up to the world too: to
  the one it was opened from, or, on the place the party is in, to
  Britannia.
  In Modern and Story rules a View gem - and In Quas Wis, the View
  scroll and a crystal ball's vision, which show the same - keeps the
  shape of what it showed on the map: the mountains and peaks in its
  window of the world (the Underworld's rock with them), a town's walls,
  battlements, arrow slits and windows, and the rock round the passages
  it reached in a dungeon. Nothing else: no ground, water, door, roof or
  furniture, no place's own square (a gem finds no town, shrine or
  dungeon), and no hidden door, which stays a gap in the wall it hides
  in until the party sees it.
  The view itself keeps 1988's size and window - the 32 by 32 squares
  round the party, four pixels a square, in the middle of the map's
  square - but the Standard look draws each square as its own tile,
  shrunk, the ground laid under what stands on it as the map view does,
  and the party as its own figure, blinking. Other looks keep 1988's
  dots and lines and the square inverted. In Modern and Story rules it
  also shows who stands there - the creatures, the townsfolk and guards,
  the ships, horses and carpets left about (a yellow dot in 1988's
  symbols) - in a frame, named under it: View gem, In Quas Wis, View
  scroll or Crystal ball. Classic shows the ground alone, as 1988 did.

  <img src="screens/map.jpg" alt="The cloth map: Britannia's coasts in ink on parchment, its places in brown, forests and mountains the party has seen painted over it, and the party's own mark named Avatar" width="640">

- **Help**, as the ultima3 port's: short pages on the controls, a fight,
  the dungeons, and how the look in use shows the party. For a controller
  it opens on a picture of one, drawn as the game draws - a squared pad in
  the EGA's greys, its face buttons letters of the game's own font in
  their colours - with what each button does under it (the README's
  picture is this page).
- **Tips**, for a new player: first steps from Iolo's hut, food, reagents,
  healing, camping, poison, magic, levelling, talking, day and night,
  dungeons, doors, virtue, travel and the quest. A new game's first turn
  points to them. A character's first fights each give a tip in the log,
  one a fight and each once: X for a snap attack, Y to cast a spell, then
  LB/RB to cycle snap targets - the keyboard's keys (C, Y, [ or ]) when
  the keyboard was last pressed. They wait, from the next not yet given,
  while the keyboard is read as letters (Classic) or Snap attacks or Snap
  targets is off, and the shoulders' while the touch pad, which has none,
  was last pressed; the saved game keeps which have been given.
- **Cheats**, in the pause menu under Help: a full restore (the ship's hull
  too), gold, food, gems and keys and torches, five Glass Swords, and
  reagents - what grinding would give, for anyone who would rather not -
  Renew virtue,
  which raises the hidden karma to 75 if it is lower (where the party's
  death would put it, and enough for every word the townsfolk keep for
  the virtuous), saying so in the game's own words and never as a number,
  Add word, which makes a word from a guide known as if it had been
  heard, and Return to castle, an escape home: the end of Lord British's
  raising of a fallen party alone - "Vertigo...", and the party on foot
  in his castle at six in the morning, nothing else changed. None of it
  was in the 1988 game.

## Fixes to the 1988 game

How the biggest of these were found - in the DOS game's machine code, and
settled on the original Apple II disks - is told in
[Fixing the 1988 game](fixing-1988.md).

- **Armour protects.** In the 1988 DOS game it did nothing: a blow's damage
  was lessened by a byte of the member's record, 7 for everyone and never
  changed, and the routine that totals the armour worn, compiled to compare
  each item with -1 unsigned, never counted one and was never asked in a
  fight - so the Protection spell, which adds to it, did nothing either.
  The Apple II original totals the armour, and so does the port (with the
  Story or Modern rules' help, if wanted). The sleep potion and the Glass Sword
  below were, like it, right on the Apple II.
- **A creature's blow is rolled.** The 1988 PC game took a creature's whole
  attack every blow - a dragon's 30 each time - where the Apple II rolls 1
  to it, as a weapon's damage is rolled; the port rolls it as the Apple II
  does, so a blow is on average about half the PC game's. With the Story
  and Modern rules the heavy hitters - a gargoyle, a daemon or a dragon -
  roll half their attack to all of it (a dragon 15 to 30), so that a party
  just begun cannot outlast one; the Classic keep the Apple II's 1 to it.
- **A creature on the party's side strikes with its own skill.** A daemon
  summoned or a foe charmed, the player's to command, attacks with no
  weapon, and for a creature with none the DOS game read no stat at all -
  its chance to hit whatever lay in a register. The port gives it its own
  strength or dexterity, as on a turn of its own against the party.
- **A creature's escape is a flight.** Once every member had left the
  field, a creature of the party's escaping swept the foes off it too, and
  the fight ended as a victory - a dungeon's room cleared by it. Now it
  goes alone, and the fight ends as the members' flight did.
- **Random numbers are random.** The 1988 game drew them from a 16 bit
  number stepped the same way each time, which ran in loops - a game
  seeded into one of them saw its rolls come round every 40 or 82 - and
  tied each roll to the one before: a fight's random square, where a
  daemon is gated in or a creature teleports, could only ever be 63 of the
  field's 121. The port takes the browser's own. (A blighted towne's trees
  still fall the same way each day, by the 1988 numbers.)
- **The sleep potion sleeps its drinker.** In a fight, 1988 put to sleep
  whoever stood at the drinker's number in the party - another member, or
  a foe - once anyone ahead of them had fallen.
- **The regalia keep their power.** The Amulet, the Crown and the Black
  Badge have a slot of their own, one worn at a time: in 1988 they shared
  the lasting spell's, so a spell cast or a night's rest took their power
  away without a word. A save from before is carried over.
- **A Glass Sword shatters.** In 1988 it shattered in the wrong member's
  hand once anyone ahead of its wielder in the party had fallen, so it was
  kept for ever, a sure kill at every blow. It shatters in its wielder's
  hand now; Cheats has them five at a time for anyone who wants them.
- **A poisoned member no longer dies at an inn overnight**: they wake still
  poisoned at half their hit points (with the Story or Modern rules).
- **A bed slept in past midnight** wakes at the hour asked (the 1988 game
  slept one longer).
- **No phantom fighters.** A creature summoned, divided or set down in a
  room when every one of the field's 32 figures was taken - corpses,
  chests, loot and fields hold them - was left a live monster with the
  figure its place had last: it fought, and moved that figure about, a
  party member's even, until struck down. It is not placed now.
- **A body under gold is found.** Search in 1988 looked only at what lay
  on top of a square; a corpse under the gold another left was never
  searched.
- **What the party leaves stays where it was left.** In 1988 a vehicle
  left behind, a thing found and the creatures about all shared one table
  of 32 figures, and when it was full the next to come took the first
  slot, whatever it held: on the open sea by the Codex at night, a sea of
  pirate ships filled it, and a frigate, a skiff or a magic carpet just
  left vanished under a sea monster. A thing found in a towne
  and walked away from was the first taken for its people, and lost for
  good, as it had been found. Now each place - Britannia, the Underworld,
  each towne and each dungeon - keeps its own, across visits and in the
  saved game: three horses, three magic carpets, three skiffs and three
  frigates (a fourth lets the farthest of its kind go, never one in
  sight; with the Story and Modern rules a magic carpet left lying comes
  back to the pack once the party is in another place - a fight or a
  ladder is no other place - and the journal counts the one ridden), and 24 things lying about (bodies go first, then food, then
  gold, then arms and the rest, then chests, the farthest first). The
  one-of-a-kind finds - the HMS Cape plans, the Mystic Arms, the Sword of
  Chaos, the Jeweled Sword and the Ankh - are kept apart and never let go,
  and a moonstone dug up, the Amulet and the shards are drawn from their
  own records. When the creatures are many, the farthest out of sight
  makes room for the next, and none wanders in while every one is in
  sight. A save from before is carried over.
- **A dungeon room is won on its own floor.** A dungeon's room layouts are
  used on more than one floor, and in 1988 one won anywhere stood empty on
  every floor it was used on. With the Story and Modern rules each floor's
  room is won apart; Classic clears them all at once, as 1988 did.
- **The moments that matter wait to be read.** The game holds until A or
  Enter where the log alone was easy to miss: a Shadowlord taking back the
  Sceptre, the party's end ("The party has perished!", before All is lost
  is put), and coming up in the Underworld out of a whirlpool. The
  Shadowlord of Falsehood's pickpocket now says what went missing ("Missing:
  a gem."), and a ring that vanishes as a fight begins is named, with
  whose it was.
- **Jeremy's keys are no longer a store of them.** Yew's chef says "Have
  five!" and gives five keys before he asks 50 gold for them, so in 1988
  one who could not pay kept them anyway, and could ask again and again, to
  99 - or refuse him ("Scoundrel!", 3 karma), and keep them too. Keys not
  paid for now leave no more than five of all held: enough for a prisoner
  taken to Yew's jail, keys gone, to open the cell, as he waits by its door
  each morning and evening. One who pays gets five each time.
- **An arrest says where the party wakes.** Coming quietly, the party
  is struck down and wakes in Yew's jail, as in 1988, which said no more
  than "Thou dost awaken to..." - in a town across the sea from the one it
  was taken in, its ship left there. The log now says "You are knocked out
  and awaken in an unknown location..." the first time, and "You find
  yourself in the Yew jail again..." every time after (kept with the save).
- **A prisoner freed has a word of thanks.** Freed from the stocks or
  manacles ("I thank thee!", 2 karma), a prisoner loses their
  conversation and wanders the town, as in 1988, which then answered
  "No response!" ever after; they now say "Thank ye!". Walking into one
  talks to them, never attacks.
- **Two conversations lost a word, and have it back.** Weblock, the guide
  in Blackthorn's palace, answered Gorn with "hass": two strings of his
  file had swapped, and "He is a prisoner in the dungeon!" - meant for
  Gorn and Hassad both - could never be heard. Sir Arbuthnot of
  Greyhaven's "Art thou the one true Avatar?" had lost the Yes it listens
  for, so his "'Tis indeed an honor!" (and his asking the Avatar's name)
  was out of reach. Both are put right as the game reads the file, which
  is left as it is
  ([Fixing the 1988 game](fixing-1988.md#two-conversations-with-a-word-missing)).

## Saving

The game saves itself, as the ultima3 port does, whenever the party goes
from the outside to the inside of a place - a towne, castle, keep, hut or
dungeon - or comes out of one (never at the doors within a place), and
says "(saved)" when it has; what is saved is always the party outside, on
the place's square. It also saves at Quit (Q) and from the pause menu, to
the browser's storage. The browser is asked to keep the page's storage,
and an iOS browser tab is warned, once a day, of WebKit's seven days.

**Characters.** Several characters can be kept on one machine - people
sharing it, or one player's games side by side - each with their own
saves (eight made by hand and four autosaves) and all their own settings,
gameplay, look, sound and input alike. Create New Character adds one,
with a copy of the settings in use, and replaces nobody. With one
character Journey Onward goes straight in; with more it asks *Whose
journey?*, the newest last save first, each by name and level, where
they are and when they last saved, and its last line, Delete a
character..., lets one go with all their saves once asked twice; Delete
Character, a line of the title's own whenever a character is kept, does
the same for any of them, the only one too (Journey Onward then grey).
A newer version (in the apps, a newer release; in the browser, a build
downloaded) has a line of its own, Update (1.1.44), and the title's lines
scroll where they are more than its box's eight. Eight characters are the
most kept - each with up to twelve saves, well within the browser's few
megabytes: at eight, Create New Character offers to delete one instead,
and Import takes only a game of one already kept (Replace). The list of
characters cannot lose anyone: should it be damaged, or not written as a
character is made (the storage full), every character is still found by
their saves, and a new one's first save is never put in another's
place. The
title shows the latest character's look and plays their music, and its
Settings are theirs. A character taken up starts from nothing of anyone
else's: their own map and their own words. Saves from before characters
are shared out among their Avatars the first time this version starts,
each with the settings then in use. One character played in two windows
at once - each saving over the other's game - is warned of in both at
the next command prompt, once for each other window; windows playing
different characters are nothing to each other.

**Steam's Ultima V.** The desktop app can be what Steam's Play starts for
a copy of Ultima V bought there (the title's Steam (beta) menu, every option off until turned on; see
[Steam's Ultima V](steam.md#play-from-steam)). With Cloud saves on, its
saves are kept with Steam, in the game's folder per account and synced by
Steam Cloud, apart from any other launch's; Export and Import carry a game
across. The window title and the title screen say Ultima V Enhanced
Edition and the version, and Manage Saves ends with the two, a line each.

Saving is checked: each save is read back before the game says "(saved)"
or "Done.", and where it cannot be kept (the storage full or shut, as in
a private window) the log says "Not saved!" and the saves before it are
left as they were. The game keeps eight saves made by hand and four made at a door, each
kind apart so that neither pushes the other out (the lists mark the autosaves), and a save
of a game with nothing played since is not kept twice; when the storage is full, the oldest
earlier autosave - anyone's - makes room, then the oldest earlier save made by hand, and
nobody's last save ever does. If the last
save will not read, the newest earlier one is taken up instead. Saves
are kept packed (deflate, as plain ASCII): a long game's save - every
map walked, the whole vocabulary heard, a full journal - is over a
hundred thousand characters as text and well under half that kept, so
eight such characters keep all eight saves made by hand each in a
browser's five million characters. Saves kept as text before still read.

When all is lost, three choices are offered: Load the last save, Load an
earlier save, and Lord British's aid. The earlier saves are listed newest
first, each with the time it was made by the player's own clock ("Oct 1,
4:35 PM") and where ("Yew", "Wrong, level 3", "Britannia"); B goes back
to the three choices. The Pause menu's Manage Saves, Load a save, offers the same list,
the last save first, and asks before taking one up. At the title, Manage
Saves' Load save (2026-12-26, from the Ultima IV port) asks *Whose
save?* - each character's card, as Journey Onward shows them, skipped
with only one kept - then *Which save?*, their saves newest first, and
plays the one chosen as theirs; B goes back a step.

**When something breaks.** An error nothing catches - a crash mid-game,
or a failure to start - puts a box over the screen saying the game has
hit a problem and the last save is kept, with two choices, by d-pad and
A, keys, mouse or touch: Copy the details (the version and build, the
time, the browser, the page's query and each error with its stack, for a
bug report; where the clipboard is refused they are left selected, to
copy by hand) and Reload, which starts the page again. Up and down scroll
the details. One box opens: later errors join its details, a repeated one
counted. What is not the game's opens nothing - a browser extension,
another site's hidden "Script error.", the ResizeObserver warning, a
cancelled request. In the desktop app, a renderer that dies outright is
reloaded by the window, at most three times a minute. The desktop app
also checks its own code as it loads (Electron's ASAR integrity and
load-only-from-ASAR fuses, with running as Node, NODE_OPTIONS and the
inspector turned off): an altered copy refuses to start.

Export and Import (Manage Saves, on the title menu and the Pause menu) work all on the screen, so a controller can
do them, a character at a time: the game in play, or at the title the
one chosen (*Export whose game?*, where there are more), goes with its
settings to the clipboard or to a file (`ultima5-Name-YYYYMMDD-HHMM.json`),
and comes back from either, checked - a file that is not an Ultima V
save says why - as a new character once Add is chosen; where one of the
same name is kept, Replace puts it in their game's place (the game it
replaces kept among their earlier saves) and Keep both adds it beside
them. A file from before characters, without settings, takes a copy of
those in use. An export is 7-bit ASCII on one line - any other letter
in a journal written as its JSON escape - so it comes through mail, chat
and clipboards whole; and what they do to text on the way (lines
broken, quotes curled, a byte-order mark, zero-width or unbreakable
spaces put in) is undone on Import, where the text will not read as it
came. In the Android app, Export's To a file
opens Android's own picker for where the file goes, offered by that
name; the name can be changed there, and the game says the name it was
saved by. Cancelling the picker saves nothing.
Import's From a file opens Android's picker for a file to read.

Import Ultima IV Save (Manage Saves) brings an Avatar over from the
Ultima IV port's export, as 1988's transfer from Ultima IV did, but
nothing of their strength: no stats, experience, level, gold or items.
The character is made as a new one is, every answer already chosen as
it was in Ultima IV, to keep with one press or change: the name (cut to
eight letters), Lady or Sir, the look at the mirror, the rules at Thine
Adventure, and the gypsy's seven questions in the order Ultima IV asked
them, each starting on the answer given there. In the Enhanced look the
Avatar starts at that answer's bowl with its fire lit; in the original
looks the question ends with *(Return: A, as in Ultima IV)*, and A and B
answer as ever. Answer one differently and the questions after are drawn
as usual, each starting on the virtue Ultima IV favoured more. Stats come
only from the answers, so an Avatar who finished Ultima IV and one who
had just begun, read alike, start alike. An older export without the
questions gives the virtues' counts, or only the class, and a reading
is built from those that gives the same counts. The game made knows the
mantras learnt and has each shrine reached found on the map (but
Spirituality's, which Ultima V finds when the Avatar kneels there), the
companions wear the looks they had, and the game's own settings come
too (the tiles, font, shader and the like; Ranged fights are Ultima
IV's alone, and input and volume stay the device's). An Ultima V export,
a newer Ultima IV's or anything else is refused with why, and the plain
Import, given an Ultima IV export, points here.

## Under the hood: how the Enhanced interface is drawn

- **The screen** is 1280 by 800, four times the EGA's each way, a tile 64
  pixels. The canvas has the display's own pixels: the picture is enlarged
  to them by the nearest pixel, every edge hard (`?scale=smooth` shows the
  alternative: grown square-edged to the whole number past them and shrunk
  smoothed), and made smaller, on a small phone, smoothed.
- **The frame and menus** (the Remastered look's; every other look has
  its machine's own flat frame) are the ultima3 Standard copper, cut at the
  screen's own size rather than coloured in EGA blocks: the frame's shape
  (and its dark rim) followed along every curve and slanted end, and
  bevelled as that port's frame is, a ridge of light along an edge facing
  up or left and shade along a foot. The caps either side of a border's
  title, and the log's prompt, are drawn as that port's are (that port's
  own pieces, `standard-caps.png`, where no bar runs into one).
- **The frame takes the colour of where the party is**, its copper's light
  and shade kept: copper in a towne, castle or keep - safe - and purple in
  a towne a Shadowlord is in; blue out in Britannia and at sea, a quarter
  darker at night, its dusk and dawn the world's own (dark from 8 in the
  evening till 5, the game's twilight between, eased minute by minute; a
  night in camp changes it at once); a soft gold at a shrine and at the Codex; grey in
  a dungeon, darker on each level down, darkest in the Underworld. A
  fight or a camp is coloured as where it is; the title, the story's
  pages, death and the ending stay copper. Each tone is as light to the
  eye as the copper, the menus and dialogs with it, and it changes at
  once.
- **The lettering** is set in a real font at the display's own size over
  each text cell, sharp however large the window: Sixtyfour (Jens Kutilek,
  SIL Open Font License 1.1, `public/fonts`), its strokes thickened a
  little, or the font chosen in Appearance - Atkinson Hyperlegible Mono
  (the Braille Institute of America, SIL Open Font License 1.1) or
  OpenDyslexic Mono (Abbie Gonzalez, opendyslexic.org; Bitstream Vera
  licence and CC BY 3.0) - or, with DOS, the game's own glyphs. Each letter is kept while its cell's pixels stay as the game
  drew them, and gone once anything is drawn over it (the ultima3 port's
  Standard font, `standard-font.png`, is drawn only until the fonts have
  loaded, or where they cannot be). The game's own symbols - the waiting
  cursor, the regalia, a list's box, the moons and the icons - are its own
  shapes, doubled twice and filled as outlines at the display's size.
- **The runes** are set in Britannian Runes II (its maker unknown; from
  [The Almighty Guru's Game Font Database, Ultima](https://www.thealmightyguru.com/GameFonts/Series-Ultima.html)),
  and their English in Sixtyfour,
  the lettering's own face, the runes that stand for two letters - TH, EE,
  NG, EA, ST - kept to one cell each so a sign keeps its shape. A word
  spoken in runes reads in the colour of what it is: a mantra, or the
  answer to the Codex's quest, blue; a dungeon's Word of Power, a
  dungeon's name or a Shadowlord's, the red its signs are cut in; a
  spell's syllables, a password or an insult, grey. A sign on a dungeon's
  wall is cut from the same runes, grooved in that red into a plate in the
  cobbles' colours, with a bevelled edge and bolts, plate and letters both
  at the coarser grain of the corridor's own pictures. A sign is seen
  before the party stands at it (1988 shows one only on the wall right
  ahead): two squares down the passage, smaller, and on the side walls
  beside the party or the square ahead, running away along the wall as
  its bricks do - in its runes alone, at the corridor's grain, read only
  from right in front of it. `standard-runes.png`
  (`npm run runes`, drawn from Sixtyfour) stands in where the fonts cannot
  be had. A line drawn
  again as it was shows its runes read.
- **The story pages** are set in IM Fell English (Igino Marini, SIL Open
  Font License 1.1), all of a page's prose in one block, ragged right, in
  whichever clear space of the page lets it be largest, its first letter in
  UnifrakturMaguntia (SIL OFL 1.1), where 1988 ran it justified round the
  picture.
- **The pictures** the game draws are the player's own copy's, as it is
  shown. The introduction, the gypsy's cards and the ending are its own
  pixels in its own colours, each a square block. In the Remastered look
  the first-person dungeon's walls and things (DNG1-3.16, ITEMS.16) are
  recoloured only - the corridor's colours, a wall in its dungeon's light,
  each pixel a square block, the stipple and dithers as drawn; a skeleton
  or a fall of rock is found where its picture differs from the plain
  wall's, a door by its own colours. The corridor's creatures (MON0-7.16)
  keep their pixels in Remastered's toned colours, each a square block
  too, as PC EGA draws them. The dungeon view is shown in the map's
  square as it is drawn, at the colour page's own four times, in a black
  border: grown to fill it, each pixel four or five of the square's, a
  dither's dots beat in bands. Shrunk beside the whole-level map, each
  pixel the view's it covers, weighed by how much of it each covers.
- **The Remastered tiles** are derived at run time from the player's
  TILES.16: lifted off the ground they were drawn on, toned to the Standard
  palette, recoloured where a colour read wrongly, redrawn where they were
  blobs, and re-derived whenever the EGA animator changes a tile. The
  Avatar's appearance is painted through region rules (skin, hair, main
  clothes, trim, headgear, the jester's hood, the beard) per figure and
  frame. `docs/standard-originals.md` is the
  tile-by-tile record.
- **The PC speaker** (Upgrade (2001)'s effects) runs the DOS game's four
  sound routines as their loops ran at DOSBox's speed.
- **The effects suites** are rendered ahead, one Opus file a suite with a
  manifest of where each sound lies in it (`npm run sfx`,
  `web/tools/sfx/`): the scores through each soundtrack's own renderer,
  the magic and the sounds of things made once for all three, everything
  checked against the music for loudness and harshness. The page keeps
  the three files with it, offline, and plays an effect as a slice of the
  chosen one (`web/src/ui/sfxBank.ts`); the sound test page
  (`sounds.html`) plays every one, and every tune in every arrangement
  under it.
- **The text layer** keeps a record of what it drew, so an overlay (the
  Enhanced interface's full-height party panel is one) can cover part of a text
  window while the window goes on underneath: see `docs/text-overlays.md`.
