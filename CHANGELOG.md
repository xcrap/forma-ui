# Forma UI changelog

## 0.8.0 (2027-01-02)

Nine new components: Card stack, Swipe list, Ruler, Wheel, Work steps, Contents rail, Live activity, Signature and Week planner. A Slider can show amounts above its track, and the Navbar of a phone can float.

### Look at these when you update

1. In a **Slider** with two thumbs, a press beside them makes the nearest one glide to its place, as with one thumb. The value is there at once, as before. The thumb you hold also stands a little taller.

### New components

1. **Card stack** keeps cards, passes and tickets on each other like a wallet. Press one and it comes forward while the others slide together below it. Press it again, pull it down or press Escape, and it goes back. With `data-fui="card-pile"`, or `CardPile` in React, notices lie on each other, fan out under a mouse and can be dismissed one by one.
2. **Swipe list** is a list whose rows can be pulled aside to archive, delete or snooze. A little pull shows the actions, a far one does the outermost at once, and a mouse, keys and screen readers find the same buttons at the end of the row. Your server can take its time or refuse, and then the row comes back.
3. **Ruler** sets an amount out of many by sliding a scale under a needle: a weight, an angle, a zoom. Throw it, press a mark, or press the number and type. It is a native range, so forms, keys and screen readers work by themselves, and `fui:ruler-slide`, or `onSlide` in React, tells your page every place between two steps.
4. **Wheel** turns drums by hand to a time, a duration or a few words. Each drum is a select of your form, and without JavaScript the selects stay. Arrow keys, typed digits, a mouse wheel and a trackpad turn it as well.
5. **Work steps** shows what an assistant does while it works, one question that needs a yes, and then its answer with the sources. When the work is done it folds into one line. A screen reader hears the large changes, and never every word.
6. **Contents rail** shows the headings of a long text as fine lines beside it. They light up as you read, lean towards the pointer and open into the list. On a phone it is a button that says where you are. Write the links yourself, or name the article and it makes the list from the headings.
7. **Live activity** shows what is going on, such as an upload, a call or a break, in a small pill that grows into a panel. The newest one speaks, and the one before it stands beside it as a circle. Without JavaScript the panels still open.
8. **Signature** is a line to sign on with a finger, a pen or the mouse, or by typing a name. A drawing is sent as a small SVG in dark ink, whatever the theme is. It has Undo and Clear, and without JavaScript it is a text field for the name.
9. **Week planner** shows events by day and hour, and lets people make, move and stretch them with a mouse, a finger or keys. Your page hears of every change before it happens and can refuse it. It also shows rooms or people side by side, and a plain timetable that needs no JavaScript.

### New in components

1. A **Slider** can show amounts above its track, as bars or as a curve: how many places there are at each price, or photos in each year. Add `data-amounts` and say in `data-amounts-label` what they show. In React these are `amounts` and `amountsLabel`.
2. Pull between the two thumbs of a **Slider** with amounts to move both. Shift with an arrow key does the same.
3. `data-input-target` ties a **Slider** to one or two number fields, without a script. In React it is `inputTarget`.
4. The **Navbar** at the bottom of a phone can float over the page with `data-appearance="floating"`. It draws itself together while the page scrolls down and comes back on the way up, and its mark travels to the page you choose.
5. `data-labels` on a floating **Navbar** shows the words under every icon, only beside the chosen one, or not at all. A **Dropdown** in its actions grows out of a round button beside the bar.
6. `pour` from `formafui/pour` writes an answer as it arrives, from a stream of text and elements. Text is never read as HTML. In React, give the stream to `answer` of **Work steps**.
7. `data-tap="open"` on a **Hover card** lets the first tap show the card and the next one follow the link. In React that is `tap="open"`. `SourceMark` is a small mark for a source that has it built in.

### Tailwind and the fui command

1. `fui build --watch` also notices your changes while the system is too busy to report them. Before, it could miss one for good on a Mac under heavy load.

### Fixed in components

1. Two thumbs of a **Slider** at the same value come apart in the direction you pull. Before, one of them could be stuck.
2. A finger that lands on a **Slider** with two thumbs and then scrolls the page leaves the value as it was.
3. Code in a `pre` inside an article **Text** has the code face of the library. Before, it had the one of the browser.
4. A **Slider** that your page moves while somebody holds it lets go of the thumb. Before, the thumb could follow the mouse after the button was up.
5. A **Date picker** with one button shows the name of the period that was pressed, also when two periods have the same days. On 1 January, Year to date was shown as Today.
6. The bar for chosen rows or pictures, an **Action bar** in a Table or a Gallery, stays in Safari. It went and came again several times a second, and took the focus away from its buttons.
7. An **Action bar** in a Table also stays when all chosen rows are on other pages.
8. A **Dialog** that is a sheet stays where it is while the same finger drags something inside it, such as a card.
9. Kanban: a key that you press right after you drop a card is no longer lost while the page is busy.

## 0.7.1 (2026-12-28)

Keep your place in a list, save views and act on rows across pages. The fui command can now explain why a component ended up in a build.

### New in components

1. Connect the filters, sort order and page of a **Table** to the address with `createList` or `useList`. Back and Forward restore the list.
2. Save, rename and share a view of a **Table**. The link leaves out the page and selection.
3. Select rows across pages of a **Table**, or select every match and uncheck the exceptions. The selection bar can show the total across all pages.
4. Offer an Undo action in a **Toast** with `notifyUndo`. It waits for your function and reports a failure if the change could not be reversed.
5. The reader can reorder or hide columns in a **Table**. Remember one order and separate choices of visible columns for phones and wider screens.

### Tailwind and the fui command

1. Run `fui check --why dialog` to see which files, lines and dependencies brought a component into the build. Add `--json` for a script.

### Fixed in components

1. A **Date picker** or **Datetime picker** keeps its width as it loads in Chrome, even with a font that has wide numbers.
2. Pressing Escape a second time on a controlled **Dialog** or **Popover** now closes it without animation even if the page takes a moment to respond.

## 0.7.0 (2026-12-27)

Five new components: Knob, Timer, Dial, Rolling number and Hold button. A donut in a Chart moves with its amounts, and a fine line runs to the part you point at.

### Look at these when you update

1. A donut in a **Chart** has a fine line around it, about 5 px outside the ring. If something cuts it off, give the chart a little room, or set `--fui-chart-ring-line: transparent` to leave it out.
2. When the pointer leaves a donut, `fui:point-change` and `onPointChange` say -1 a tenth of a second later than before, so the total does not flash on the way from the ring to a name.

### New components

1. **Knob** is a dial to turn, for a temperature, a volume or any amount that is worth its space. It can show how it is now beside what you want, with words of your own under the number. It is a native range, so forms, keys and screen readers work by themselves, and a page still scrolls when a finger starts in its middle.
2. **Timer** counts down the time that is left, or up from the start, in a ring of ticks, dots or one line, or as small as the text around it. Buttons on the page start, pause and extend it without a script of yours, and it stays right after a sleep or in a hidden tab.
3. **Dial** shows a value that keeps changing on a round gauge, such as a speed or the load of a server. Set the value of the native meter in it, and the needle and the number follow.
4. **Rolling number** lets the digits of a value roll to the next one, up when it grows and down when it falls. It takes the language of the page, and stays one text to read, copy and find. With `data-fui="rolling-text"`, or `RollingText` in React, a short line such as a status or the label of a button rolls to its next text.
5. **Hold button** asks to be held for what cannot be undone, such as deleting a workspace or paying an amount. Who cannot hold presses twice, and your page hears one ordinary click either way. Without JavaScript it acts at the first press, so let your server or an **Alert dialog** ask there.

### New in components

1. A donut in a **Chart** now moves. Its parts grow and shrink when the amounts change, a fine line runs to the part you point at, and the number in the middle rolls. What a key does is there at once.
2. `data-thickness="thin"` makes a donut in a **Chart** a fine ring around a large number, and `data-ink` draws it in the color of the text. In React these are `thickness="thin"` and `ink`.
3. The middle of a donut in a **Chart** also says the note of the row that is read, such as “Heating, Wed 20”.

### Fixed in components

1. A part of a donut in a **Chart** stays on show while you press its name. Before, the total could appear until you let go.
2. A **Chart** that was out of sight, such as in a dialog that closed or behind another tab, reads its values again when it comes back, and shows the data that came in the meantime.
3. When rows come, go or change places while a part of a donut in a **Chart** is read, that same row stays on show, and a screen reader hears it too. Before, it could be the one beside it.
4. `data-done-tick` on a **Button** also works when `data-busy` is on its form.
5. In Safari and Firefox, a **Popover** that is a sheet on a phone leaves as fast as in other browsers. Before, it took as long as it does to open.

### Fixed in React

1. A **Chart** writes its numbers in the language of `<Words>` on the server too, so they no longer change after the page has loaded. A `locale` that does not exist no longer breaks it.
2. The ring of a **Meter** has the color of the browser's own meter when its value lies outside its range.

## 0.6.1 (2026-12-27)

More than forty faults are gone, found in a search through every component. Most of them showed in Safari, with a key at the wrong moment, or while something was still moving.

### Look at these when you update

1. When a page closes a **Dialog** and not the one that is open inside it, the inner one stays in sight and can be used. Before, it was gone from sight and still blocked the page. If you want both to go, close both.

### Tailwind and the fui command

1. The tick of a **Button** with `data-done-tick` now also shows in the smaller stylesheets that `fui` builds from your templates. Before, the word “Done” appeared on the page instead.

### Fixed in components

1. A **Table** or **Item list** you are reading stays still when rows come or go above it. A row whose details arrive while it opens closes without a jump, and what stands below follows when the only row goes.
2. Sorting a long **Table** no longer holds up Safari for seconds. A column there is as wide as you let it go.
3. In Safari, a sheet of **Dialog** that takes the place of another one keeps the focus, a page can again refuse to close it with the `cancel` event, and a fast double click on its button counts once.
4. When a **Dialog** opens another one and closes, the focus goes back to the button of the first once the second one closes too.
5. A sheet that you catch on its way back no longer jumps when you pull it again.
6. The tooltip of a button no longer appears in Safari when you close the dialog it opened with the mouse.
7. The **Command palette** fits into a low window, such as a phone on its side.
8. The buttons of a **Carousel** also work while its slides still glide after a drag, and its count and dots stay right when fewer slides fit. Slides that you pull past the end come back without a swing to the other side.
9. A card of a **Kanban** no longer disappears when its lane is taken away just before you let go. Escape puts a dragged card, or a picture in a **Gallery**, back at once.
10. In the **Gallery viewer**, a picture that you close while it is still loading goes back to its thumbnail without a jump. What a key does there happens at once, and an arrow key while a picture gets smaller leaves it in the middle.
11. In Chrome, the other messages of a **Toast** region leave in their time again after you have closed one of them with the mouse. One that you dismiss while it grows no longer pushes the others.
12. A **Banner** or **Callout** at the top of a sticky header closes in its place, without a jump.
13. An **Accordion** whose sections your page keeps opens and closes at once with a key, and smoothly in Safari. A link to a place inside a closed section opens it and goes there.
14. A **Dropdown** inside the panel of a **Navbar** menu opens in its place again, and the links of a folded Navbar fade instead of vanishing. There, Escape closes the Dropdown first and the menu around it only the second time.
15. An open submenu stays beside its row when the page scrolls, and rows that arrive in it stay inside the window. An arrow key that goes to another row closes the submenu that the mouse opened.
16. The arrow keys go on working in a menu when the row with the focus goes away.
17. The list of an **Autocomplete** closes when Enter sends the form, and one that somebody has closed stays closed when suggestions arrive later.
18. The list of names in a **Composer** and the list of blocks in an **Editor** stay with the text when the page scrolls. A form that is reset closes them.
19. In a **Composer**, the list closes once a name is chosen. Before, it could open again, and Enter chose the name a second time instead of sending the message.
20. On a touch screen, the square of a small stop button in a **Composer** is in the middle, not in the corner.
21. A **Calendar** stays at the month on show when its prices or bookings arrive, and its years have the same figures as its days, for example in Arabic.
22. In Safari, a **Calendar** with a shortest or longest stay takes the first press on a day, also right after a date was typed, and Space opens a **Date picker** also after typing.
23. An empty **Date picker** opens at today, also on a page that has been open since yesterday.
24. A **Time picker** that runs over midnight keeps a time after midnight when you change its minutes.
25. In Safari, a thumb of a **Slider** with two thumbs no longer follows the pointer after you let it go.
26. A **Phone input** reads numbers that are typed with Hindi, Bengali, Thai and other local figures, and the bold ones that people copy from a profile.
27. A **File upload** with `accept="*/*"` takes every file. Before, it refused them all.
28. A very long word, such as a link, goes on in the next line in a **Card**, an **Accordion** and a **Timeline**. Before, it was cut off or made the page wider. On a phone with large text, the margins of a **Card** leave more of its width to the words.
29. In Safari, the arrows of a **Select** stay still when its list opens.
30. The tick of a copy button keeps its size when you press it again.
31. When a page sets light and dark right after each other, the last choice counts.

### Fixed in React

1. In Safari, a sheet that somebody closed just before its page went out of sight stays closed when an `<Activity>` brings that page back, and `onOpenChange` is called.
2. A **Button** with `doneTick` and `loading` shows its tick when the promise ends, never after work that failed, and a new press takes the old tick away. The ring and the tick are there at once when a key started the work.
3. A **Rating** without a `value` that becomes `readOnly` keeps and sends the stars somebody chose, also after its form is reset.
4. A **Slider** shows the right numbers when it changes between one value and two.
5. A **Progress** says 0% and no longer NaN% while both `value` and `max` are 0.

## 0.6.0 (2026-12-27)

Components now share one calm way to move: rows, menus, sheets and marks go to their new place instead of jumping there. What somebody does with a key happens at once, and with reduced motion only soft fades are left.

### Look at these when you update

1. A **Dialog** that somebody opens or closes with a key is there or gone at once, as menus already were. The same goes for the new motion below, the list of a **Pillbox**, a **Hover card** and the **Gallery viewer**. With a mouse or a finger it still moves.
2. `--fui-ease-spring` now goes a little past its goal and comes back. Set it to `cubic-bezier(0.2, 0.9, 0.3, 1)` for the curve you had.
3. The send button of a **Composer** is quiet while the field is empty. It takes its color with the first letter.
4. When somebody chooses light or dark, `data-theme` on the page changes one frame later than before. Use `watchDark()` if your own code follows it.
5. A **Table** is now `position: relative`. Check anything of your own that you place over one with `position: absolute`.
6. Menus, lists, tooltips and messages now leave in 120 ms, faster than they come. If a timer in your own code waits for that, make it shorter.
7. In Safari and Firefox, a sheet of **Dialog** or **Popover** now stays open for the moment it takes to glide out. If your own code does something with the page behind it, wait for `fui:open-change`, or for `onOpenChange` in React.

### New in components

1. **Table** and **Item list** rows slide to their new places when a row opens, arrives or leaves.
2. The menus of one **Navbar** share a panel that moves from one button to the next.
3. The month of a **Calendar** or **Date picker** slides out as the next one slides in.
4. The bars of a **Chart** grow or shrink to their new values.
5. A **Dialog** changes its height in one movement when you show the next step in it.
6. A message under a **Field** makes room for itself and gives the room back.
7. In a **Tags input**, the other tags close the gap when one leaves.
8. The line of a **Stepper** fills before the next step takes its mark, and a finished step draws its tick.
9. Going from light to dark, the whole page fades as one picture. Another look changes all its colors in the same frame.
10. A **Toast** that you update takes its new size in one movement. Its spinner keeps turning and ends as a tick.
11. The thumb of a **Slider** glides to where you press, and is under your finger as soon as you drag.
12. A picture that you pick up in a **Gallery** rises a little, and comes down as it lands.
13. A **Button** can show a tick when its work went well. Set `doneTick` in React, or `data-done-tick` beside `data-busy="auto"` in HTML, and let the promise fail when the work did.
14. An **Accordion**, a **Tree**, a **Sidebar** and the options below a **Switch** open in one movement and close a little faster.
15. When somebody dismisses a **Callout** or a **Banner**, the page closes over it in one movement.
16. A finished upload in a **File upload** runs its bar to the end and draws a tick, and `data-done-label` changes the word for it. When a file is removed there or in a **File picker**, the others close the gap.
17. The divider of **Compare** glides to where you press.
18. The mark of **Tabs** and **Segmented control** settles at its new place, and the dot of a **Carousel** travels to the next one. The thumbnails scroll along.
19. The ticks in a **Checkbox**, a **Select** with several choices and a **Color picker** are drawn from the short stroke to the long one, and the dot of a **Radio** lands.
20. In a **Pillbox**, the other names close the gap when one leaves.
21. A **Toast** that says the same again shows that it does. The rest of the pile closes the gap when one goes.
22. A **Button** gives way in proportion to its size: a small one with an icon more, a wide one less.

### Tailwind and the fui command

1. New variables for motion: `--fui-ease-settle`, `--fui-duration-exit` and `--fui-duration-settle`. They follow `--fui-motion-duration`, like the others.
2. The band of a **Skeleton** keeps its pace when you change `--fui-motion-duration`, and stops at `0s`.

### Fixed in components

1. With `--fui-motion-duration: 0s`, the **Gallery viewer**, a dragged **Carousel** and a swiped sheet or message now stop moving too.
2. With reduced motion, the list of a **Select** no longer grows and a sheet stays in place when another opens over it.
3. A **Toast** does not arrive a second time when a dialog opens.
4. From one submenu to the next, the two lists no longer show through each other.
5. The color of a **Meter** changes together with its length.
6. A sheet of **Dialog** or **Popover** glides out over its edge when you push it away with a finger. In Safari it now also does so when you close it with a button or a tap outside. Before, it vanished.
7. With reduced motion, a **Progress** ring without a value fades slowly instead of turning, and a **Skeleton** with `data-animation="pulse"` stays still.
8. In a **Gallery** or **File upload** that people can arrange, a tile stays above the others until it has landed. You can catch it again on its way, and it follows your pointer.
9. Open folders in a **Tree** show the open folder icon again.
10. The stop button of **Composer** shows its square in forced colors.
11. A frameless **Card** with a link no longer gets the shadow of a full card under the mouse.

## 0.5.0 (2026-12-27)

Popovers can keep keyboard focus inside, and tabs can wait to load a panel until its first visit. Segmented controls can clear the current choice, and pagination works without page URLs.

### New in components

1. **Popover** can keep focus inside with `modal`. The first tap outside closes the panel without pressing anything underneath. In React, `triggerAsChild` lets your own button open it.
2. React **Tabs** can keep a panel after its first visit with `mount="lazy"` or keep only the current content with `mount="active"`. Use `hideList` when a separate control chooses the panel.
3. **Segmented control** can now clear the selection when you press the same option again. Set `clearable` in React or use `data-clearable` in HTML.
4. React **Pagination** uses buttons when you supply `count`, `current` and `onPageChange` without URLs. Use `loading` or `disabled` to pause page changes.

## 0.4.1 (2026-12-27)

Large tables open faster, and selecting items in a tree or filtering autocomplete suggestions takes less time. The `fui` command uses less memory and finds components more reliably in React projects.

### Tailwind and the fui command

1. `fui` and Tailwind now find both choices in expressions such as `node.dataset.fui = 'button' === mode ? 'dialog' : 'alert-dialog'`.
2. Tooltip styles for Button and Cluster follow named React exports through local files included in the scan.
3. `fui` scans the same files in an explicit input folder whether you start inside it or outside it. Watch mode now follows a file link when you point it at another file.
4. `fui check` uses less memory on large React projects and resolves repeated imports faster. Large Tailwind inline ranges also take less memory to scan.

### Fixed in components

1. **Pillbox** keeps focus on the option you reach with an arrow key, even if the list has just opened. Pressing Space selects that option.
2. **Gallery** skips disabled items when you hold Shift to select a range, even if you click the edge of a checkbox.
3. **Gallery** and **Gallery viewer** keep the picture, download and address together when links change or move, even for pictures loaded in advance.
4. **Sidebar** releases the rest of the page when changing its breakpoint turns an open sheet into a desktop panel.
5. **Tree** reports the right selection to screen readers when switching between single and multiple selection. Moving an item to another tree keeps both trees reachable with Tab.
6. **Table** opens faster with many resizable columns. Moving or removing columns no longer leaves a resize handle on the last column.
7. In Safari, a **Table** placed directly inside a frame now responds to repeated column resizing.
8. **Autocomplete** reuses matching options as you type, and selecting a row in a large **Tree** takes less work.

## 0.4.0 (2026-12-27)

Galleries and file uploads now handle photos and videos together, and sidebars can sit on either side. Fields use the new Air focus style, and `fui` builds smaller bundles and gives coding assistants offline access to the catalog.

### Look at these when you update

1. **File upload** controls sit farther from the edges of each tile. On touch screens, tile widths below 8.5rem now use 8.5rem when space allows. Check how many fit in a row if you set `--fui-file-upload-tile-width`.
2. Labels and controls sit farther from the edges of **Gallery** images. The buttons are round. Check the spacing if you place your own controls beside them.
3. Fields now use Air, a thin focus line separated from the field by a small gap, in place of `--fui-focus-halo` or `--fui-danger-halo`. If you set a custom focus color, use `--fui-field-focus: var(--fui-focus)` to match it.

### New in components

1. A **Gallery** can mix photographs and videos. The viewer pauses a video when you move to another item or close it.
2. **File upload** previews local videos and lets people move a new or existing file to the cover position.
3. A **Sidebar** can sit at the end of the reading direction, show a separate action beside a link and wrap labels onto several lines.
4. **Icon** adds `video`, `volume-2`, `volume-x`, `captions` and `palette`.
5. In HTML, you can prevent the **Table** selection announcement when your page announces its own total across pages. Call `event.preventDefault()` on `fui:table-select`.

### Tailwind and the fui command

1. `fui build` includes fewer unused styles and less JavaScript in component bundles.
2. `fui mcp` lets coding assistants search the installed catalog and read examples offline.

### Fixed in components

1. Closing a viewer when the page is replaced no longer interrupts cleanup while returning focus.
2. **Sidebar** labels stay round on touch screens. The action beside a group heading lines up with its text.
3. **Input** shows an ellipsis when its placeholder is too wide for the field.
4. **Table** keeps the correct labels in narrow layouts when a heading or a cell spans several columns.
5. A **Gallery** selection bar leaves the first row of checkboxes clear as you scroll.
6. **Action bar** no longer announces a message marked `hidden` or `aria-hidden="true"`.

### Fixed in React

1. **File upload** no longer shows a completed file twice when you add it to the saved list.

## 0.3.0 (2026-12-26)

The components use your page’s font by default. The `fui` command finds examples faster and reuses unchanged files in watch mode.

### Look at these when you update

1. Components now use your page’s font and load no fonts by default. To keep DM Sans and its matching digits for tables, import `formafui/styles/typography.css` or link `/forma/styles/typography.css` after the main stylesheet.
2. If you copied the `font` rule for the body, replace `var(--fui-font)` with `var(--fui-font, system-ui, sans-serif)` so the rule works when no font is set.

### Tailwind and the fui command

1. `fui search` finds components and examples faster.
2. In watch mode, `fui` reuses unchanged CSS or JavaScript when only the other file needs rebuilding.

### Fixed in components

1. A **Filter bar** now shows both dates in an ISO range even with a monospaced font.
2. In a **Gallery**, the up and down arrow keys no longer cause an error when the caption cannot scroll any farther.
3. In a **Composer**, moving the pointer over an attachment name that fits no longer causes an error.
4. On phones, wide tables give row headings more room when the page uses a wider font.
5. On narrow screens, a **Callout** moves text below its icon before splitting a long word.

## 0.2.2 (2026-12-26)

Long command lists, trees and tables respond faster. The fui command does less work when you edit a template and ships less JavaScript for four common controls.

### Tailwind and the fui command

1. `fui search` finds tables when you look for tabular figures, digits or a date column.
2. The files that `fui build` makes for Copy, Password Input, Number Input and Segmented carry less JavaScript. In watch mode an edit to a template takes less work.

### Fixed in components

1. Moving through a long list of commands, selecting a branch of a tree and updating a table are faster.
2. A form with a field named `getAttribute` can start and submit normally. A command palette inside another action leaves that action alone.
3. On a phone, a table with a title, a status and three buttons no longer scrolls sideways by a few pixels.

## 0.2.1 (2026-12-26)

Typed periods in another language than the page, dates that line up in a table, and a tidier filter bar and table on a phone.

### Look at these when you update

1. A typed period on a page with `data-format="iso"` and `lang="en"` no longer reads 3/12/2026 as 12 March. It could also be 3 December, so it stays as it was typed, with a message. With `lang="en-US"`, `lang="en-GB"` or `data-typed="pt"` it is clear, and is read.

### New in components

1. `data-typed="pt"` (`typed="pt"`) understands periods in another language than the page is in, such as "3 dez 2026" on an English page. You can name several, with a space between them.
2. Dates in a table line up digit by digit when they stand in a `<time>`. For dates somewhere else, set `font-family: var(--fui-font-numeric)`.

### Fixed in components

1. In a filter bar with `data-layout="toolbar"`, a typed period stands in one row with the other filters. Its label is in the empty field, and with `data-format="iso"` it is only as wide as its dates.
2. On a phone, the columns of a table stand closer together, so three small buttons in the last one fit.
3. The bar of a gallery with photographs that are already selected no longer changes its shape right after the page has opened.

## 0.2.0 (2026-12-26)

Four new components, dates as `2026-08-30`, uploads that go on after a lost connection, and a long list of fixes. Read what to look at when you update, because a few names and defaults are different.

### Look at these when you update

1. Variables that only the library used are private now and start with `--_`: those of tones (`--fui-tone`, `--fui-on-tone`), the color mixer, sliders, menus, pickers, popovers, the time columns and the one-time code. In your CSS, use the documented variables, such as `--fui-danger-soft` or `--fui-dialog-padding`.
2. A table directly in a card with `data-layout="panel"` lines up with the title, without a body part around it.
3. On a server, `<Words words>` counts only inside itself. Before, it changed the words for every visitor of that server.
4. A one-time code with `inputmode="numeric"` takes only digits.
5. If a page without a build step has `formafui@0.1/` in its addresses, write the whole version there. Behind a short number, a new version could leave a returning visitor without the parts that load later, such as the date picker.
6. React: `title` of `TableFrame` is the title above the table, and no longer a tooltip. `onClick` of `Stat` makes the figure a button. The page size of `Pagination` is a `SelectMenu` in place of a native select.
7. A phone field with your own list of countries is one field now, as with the automatic list. For two fields, set `data-layout="separate"`. In React there is one more element around its `select`.
8. With Trusted Types, the rich text editor needs two policies: `trusted-types forma-editor ProseMirrorClipboard`. Without the second one, nothing can be pasted.
9. A toast that your HTML already has in its `toast-region` closes by itself now, after 5 seconds, or after 20 with a button or a link in it. To keep it until somebody closes it, set `data-duration="0"`.
10. A typed period no longer guesses: "3 and 10 June" stays as it was typed, with a message. To read "and" as "until" again, add it to `data-join-words`.
11. A form that was sent, and that the reader comes back to with the Back button, shows "Already sent" in its save bar until a field changes again. Before, it said that there are unsaved changes. Change the words with `data-sent-label` or `setWords()`.

### New components

1. **Gallery** (`gallery`, `Gallery`): a grid of pictures or records with labels, actions, selection, an order to drag, and empty and loading states. `data-viewer` opens pictures at full size with swipe, zoom, captions and download, in a gallery, an article or any group of links.
2. **Tags input** (`tags-input`, `TagsInput`) holds several short values as pills, with suggestions from the page or a server. New values come by typing, with Enter, a comma or a paste. Without JavaScript it is a text field with commas.
3. **Page header** (`page-header`, `PageHeader`): title with a count or a state, a text, breadcrumbs, buttons, and a line of tabs or filters below.
4. **Link** (`link`, `Link`): tones, three kinds of underline, icons, and a mark and words for links that open elsewhere.

### New in components

1. Date, datetime and time pickers and the calendar show and read `2026-08-30`, `2026-08-30 17:15` and 24 hours with `data-format="iso"` (`format="iso"`). Set it once for a whole page on `<html>`, or with `<Words dateFormat="iso">`. A date that does not exist stays as typed and says why.
2. A date picker with two fields can show one text with `data-typed` (`typed`). It understands "3 jun - 10 jul", "3 to 10 June", "yesterday" and "last 7 days".
3. File upload sends files in parts with `data-resumable` (`resumable`). They go on after a lost connection, a pause or a reload, and a form that is sent too early waits for them. It speaks tus 1.0.0, and a new guide has small servers in PHP and Node.
4. `fui:transform` (`transform`) changes or refuses a file before it is sent, for example to make a photograph smaller. `fui:upload-request` and `data-upload-headers` (`uploadHeaders`) add headers, and `fui:uploaded` (`onUploaded`) says what the server calls a file.
5. Rich text editor: justified text and keys for alignment, a menu for the style of a paragraph, and marks and paragraph styles of your own with `<datalist data-part="formats">` (`formats`). Only what is named there is kept. The toolbar stays in one row, and what does not fit goes into a menu.
6. A table frame has a header with a title, a text and buttons. The title names the table.
7. A figure (`stat`) can be a link or a button, and can be selected to filter a list.
8. Filter bar: `data-auto-submit="choices"` (`autoSubmit="choices"`) applies a choice at once and waits for Enter with a text, for a list that comes with a new page. A hidden input with `data-part="value"` counts as a filter.
9. `data-full-width="false"` (`fullWidth={false}`) makes a select or a select menu as wide as its value. Its list grows to its options.
10. `fui search` and `fui docs` have the patterns of the site, such as `fui docs sign-in`. All guides, patterns and tokens can be read without JavaScript and as Markdown.
11. "Saved" after a redirect: write a toast into the `toast-region` of the page that your server sends. It gets its close button and its time, is read out once, and does not come back with the Back button. Without JavaScript it stays as a plain message.
12. React: `level` sets the heading of `CardTitle`, `TimelineGroup` and the lanes of `Kanban`, so the title of a sign-in card can be the `h1` of the page.
13. The guides show how to sort a table on the server, put uploads into a gallery, ask before somebody leaves a page with changes, and notice that two people have changed the same record.
14. `data-changed` on an action bar (`changed`) says that a form starts with changes, such as an answer with what the server has refused.
15. React: `ToastRegion` takes messages as children, such as "Saved" after a redirect, and takes over those that the server wrote. They are plain HTML, so for a button with `onClick` call `notify()`.
16. Typed periods understand many more ways of writing in Portuguese, German, French and Spanish, such as "de 3 a 10 de junho" and "letzte 7 Tage".
17. React: return a promise from `onCardsChange` of a `Kanban` when your server answers later. A second move that is made in the meantime then keeps the first one.
18. File upload: a file that has arrived waits up to ten minutes for the answer of the server, and its row says so. Before, it counted as lost after two. A `transform` that takes longer than half a minute no longer holds up the other files.

### Tailwind and the fui command

1. Forma UI works with Tailwind CSS 4.3.0 and later. With an older one, `formafui init` and the build name both versions and the command to update.
2. `@import 'formafui'` and `fui build` read the same files as Tailwind. They follow symbolic links, `@config`, `.gitignore`, stylesheets imported from packages, and the order of your `@source` lines. When Tailwind cannot say which files it reads, the stylesheet has every component and the build says why.
3. More ways to write a component name are found. A name that cannot be read, and a typing mistake in `@source inline()` or `--include`, give a warning.
4. `fui build` replaces the icons, fonts and licenses of an older version by itself, and warns when a path does not exist or two builds share a folder.
5. `fui check` understands conditions: an id that is in both the `if` and the `else` of a template is no longer reported as used twice.
6. `fui build --watch` ends with Ctrl+C when it was started with `&`, and a typing mistake no longer empties the stylesheet.
7. `fui skill install` updates a skill that nobody has edited. An older `fui` says so when the project has another version of `formafui`.
8. `formafui init` keeps the encoding of a stylesheet, ignores comments, and explains Tailwind 3, locked files and a broken `package.json`. In a monorepo it finds PostCSS in the package of the stylesheet.
9. A folder that cannot be read no longer stops `fui build`, `fui check` or `--watch`. You get a warning with its name.
10. `bunx formafui` answers a mistake in the command with one sentence, and writes nothing.
11. The `fui` program no longer contains the path of the home folder where it was built.
12. `fui search` finds components by the name of an attribute, event, React prop or style variable, such as `fui search data-format` or `fui search --fui-gallery-gap`, and suggests an example that shows it.
13. `fui docs` has every guide of the site as text, such as `fui docs uploads` or `fui docs server-html`. `fui docs guides` lists them, and `fui search` leads to them.
14. `fui docs stack`, `theming` and `control` print the whole guide. Add `--format` or `--code` for just the example.
15. `fui check` warns about an icon that does not exist, such as `data-icon="trash"`, and suggests the nearest names, in HTML and in React.
16. `fui check` also finds unknown icon names that come from another file of yours, through exports, `tsconfig` paths and lists.
17. Very long or damaged files no longer slow down a build. The time grows evenly with their size.
18. `fui search data-theme`, `data-look` and `data-density` give the theming guide first.

### Fixed in components

1. The count on the corner of a button no longer hides its icon. The size of a filter bar reaches every control in it, and on phones its selects fill the row.
2. Callouts, tables, a kanban and fields with a side label keep their shape in narrow places. Lists, meters, dates, trees and settings rows hold together with large text.
3. Components look the same with and without the reset of Tailwind, whichever of the two you import first.
4. Photo handles, the country button of a phone number, the remove button of a pillbox, kanban titles and inline replies are 44 px on touch.
5. Pages with many elements answer faster in Chrome when something small changes or an item of a long list is moved. The same goes for long tables when the text of a cell changes, or while they are marked busy.
6. Icons, keys and flags no longer go missing for a moment in Safari.
7. The clear button of one field in a filter bar no longer empties the others.
8. F6 goes to the messages, then to an open action bar, then back. Messages are read out in dialogs in every browser, and once.
9. A screen reader hears the limit of a text with its field. In high contrast, the selected tab and the one-time code show their focus.
10. Escape, Enter and auto submit leave a word alone that an input method is still writing. Escape on a chart value in a dialog closes only the value.
11. Drags end when the button is released elsewhere, and a second finger no longer moves sliders or columns.
12. When your script or htmx replaces the open panel of a menu or a popover, the event that says it closed is sent.
13. An `aria-label` or `aria-labelledby` on a select menu wins over its label, as on any control. A carousel no longer stops between two slides in Safari.
14. After "Undo" in a toast, the focus returns to the control that it came from. When the bar of selected rows goes away, it moves to the "select all" box.
15. Opening a menu, or moving through it with the keys, no longer scrolls the page behind it.
16. With very large text on a small phone, words no longer break and nothing sticks out. A select menu keeps the width of `--fui-field-width`, and fits in table cells and settings rows.
17. `data-fui="text"` shows the alignment of a text that was written in the editor.
18. New icons: `pause`, `play` and `text-align-justify`.
19. A phone field with your own list of countries opens our list and never the one of the system. It shows the flag and the code.
20. Typing a year in a date range with day notes no longer freezes the page. The arrow keys work in an empty date field when today is out of range.
21. Messages wait while another tab is in front. `duration: Infinity` keeps one until it is dismissed, the outcome of `notify.promise` also shows after the page got a new body, and many messages at once no longer freeze the page.
22. An element that a server turns into another component in place, as Turbo does, works.
23. Search in lists finds words with I and İ in a Turkish browser.
24. In a shadow root, words and dates follow the language of the page, and Escape closes an unfolded menu. Words for `zh-Hant` count for `zh-Hant-TW`.
25. A saved look shows after the Back button. A look whose file did not arrive is asked for again.
26. A form with `data-busy="auto"` is free again when a later listener of the page stops it.
27. An upload in one request no longer stands still for ever on a dead connection. After two minutes without progress it says that the server does not answer, with Retry.
28. A phone field with `data-layout="separate"` no longer moves when the page starts or the country changes.
29. After Retry on a failed upload, the keyboard stays on the button of that file, and no longer jumps to Remove.
30. When a page takes an open dialog away, the focus returns to the button that opened it.
31. In Firefox 125 to 127, a select has its arrow again, and the bar for chosen rows shows. Shift selects a range there too.
32. A card that holds a list or figures with links no longer acts as if all of it were one link.
33. The bar with actions for chosen rows is no longer printed.
34. Every step of a stepper answers a finger over 44 px. A figure beside its trend gets smaller in a narrow column instead of breaking. The name at the foot of a compact sidebar is no longer cut.
35. A segmented control or tabs are no longer faded once there is room for all of it, for example after a phone is turned.
36. Tiles and cards are let go when the mouse button goes up outside the page.
37. Rich text editor: a link with a bold word in it is one link, the menu of further tools runs the tool that it shows, an address can be pasted into code, undo works in a text over its limit, and a reset closes the address field.
38. Composer: text that was copied together with a picture is pasted as text, and adding the same file again keeps it.
39. Names with `İ` and `ı` are found after @ and in the slash list. Table rows open inside a shadow root.
40. React: a date or a time can be typed into a picker with `value` and `onValueChange`.
41. React: Enter does not send a form again while its button is `loading`.
42. React: the address of an `Icon` can hold quotes, and cannot add styles to the page.
43. React: `data-remove-label` also names the remove buttons of the files in `items`. A disabled `Item` no longer hands your router's link an empty address.
44. React: the `ref` of a `Slider` with two thumbs is the lower one, which also has the `id` and the `name`.
45. Firefox no longer shows its own calendar icon in date fields and calendars, and the fields keep their width while the page loads. The icon no longer covers the year in a locked or disabled field.
46. In Firefox, a chart number beside the goal line is whole again, suggestions also list the options that cannot be chosen, and a heatmap stays at its latest week when it gets narrower.
47. Tables with thousands of rows sort and select many times faster. With 10,000 rows, sorting went from about 7 seconds to 2.
48. After the Back button, the bar for chosen rows and the count of a filter bar are right again.
49. The focus stays in the table when the chosen rows go, also after a question in a dialog. A table inside an opened row no longer changes the bar of the table around it.
50. Carousel: a drag ends when the mouse button went up elsewhere, and slides can be removed during a drag.
51. `fui:editor-insert` inserts what fits when the text would be over its limit.
52. A second finger no longer disturbs a drag of `resizable`. The heatmap keeps the focus on its day when the page draws the days again.
53. `Resizable`: the last panel opens when the others are taken away, and `sizes` count when another panel takes a place.
54. React: two quick moves on a `Kanban` board both count. `Tree`, `Accordion` and `Tabs` keep up with quick presses when your page holds their state.
55. React: a `Button` stays busy until both its own work and its copy are done.
56. React: `PhoneInput` can change between codes and your own list of countries, and chart targets and `TabLinks` may share a name or an address.
57. React: the spoken numbers of `RatingValue` and of the trend of a `Stat` follow the language of `Words`.
58. React: the legend of a `Chart` and the viewer of a gallery are as they were left when `<Activity>` shows a page again.
59. The bar for chosen rows keeps its words and buttons whole in a narrow table. The pagination in the footer of a table uses the room beside the words.
60. Five figures stand in one row, or three and two. What is chosen stands out more from the page in all four light looks.
61. A heatmap shows the name of a month whole or not at all. Long country codes are whole in the comfortable phone field.
62. With more contrast, chosen dates, filters, links and editor buttons, pills and kanban cards have an edge. In forced colors, the current slide, lane dots, named swatches and labels on pictures can be seen.
63. Without JavaScript, hidden elements with `data-page` that are not ours stay hidden.
64. A time picker without a last time lists the times of one day, each once, and nothing before its first one.
65. The action bar is still there after the Back button, and after a reload in Firefox, when the form has changes that are not saved, and it asks before they are lost.
66. Without `multiple`, a new file takes the place of the one from the server, which comes back when the new one is removed or the form is reset.
67. What the server says about a value goes with the next change in every component with a label of its own, and is red in radio groups and settings rows too.
68. A phone field keeps the country of its number after the Back button in Safari.
69. Fields in a React `<Activity>` still say what is wrong when the page is shown again.
70. Without JavaScript, the file button stays inside its frame.
71. A button group, a kanban board, the list of a sidebar and a list of suggestions are no longer faded once there is room for all of it.
72. In forced colors the marks of a slider, the dash in a code, the tick of a chosen figure and the edge of a flag can be seen.
73. On touch screens the box for all rows of a table stays in line when only some rows are chosen. In Chrome the thumb of a slider stays one shape in an enlarged page.
74. A message in a settings row, at one end of a date range and in a checkbox group looks the same as in a field.
75. In Safari, the bar for chosen rows of a table appears, the arrow keys of the command palette keep their row under a resting mouse, and the words of an empty album leave when a picture is added.
76. An amount is never broken inside its digits, in any browser.
77. Suggestions follow the mouse in browsers that do not say how far it moved.
78. A message that the page itself takes out of a toast region, as a swap of htmx does, is no longer read out, no longer counts for the others and gives the focus back.
79. A pile of messages follows the height of the one in front, also after a phone was turned.
80. Tinted badges stand out from cards and menus in dark mode. Long button labels in a narrow dialog stay in one line.
81. On a phone, the list of an autocomplete, a select menu, a calendar and the menus of the rich text editor stay above the keyboard. A menu of the editor also leaves the keyboard and the selection as they are.
82. Safari: Escape closes an unfolded menu of the navbar and the months of a calendar after a click, and the mouse wheel zooms in the viewer of a gallery.
83. An open tooltip, popover or hover card moves at once when its position, gap or alignment changes, or when it or its trigger gets another size.
84. Screen readers read out the first `notify()` on a page without a toast region.
85. Firefox: the Tab key no longer stops at a hidden button in date and time fields, and its own calendar no longer opens there.
86. A date or time picker that moves to another place takes on the format and the language there.
87. Undo and redo work in date and time fields with the year first and in typed periods.
88. Date and time pickers follow a script that uses `value`, `valueAsDate`, `valueAsNumber`, `stepUp()` or `stepDown()`.
89. Safari: choosing all rows of a long table is up to 19 times faster, and so is a script that checks many boxes.
90. Firefox and Safari: a large figure on its own gets smaller in a narrow card, as in Chrome, and no longer runs out of it.
91. On a small phone with large letters, a switch goes below its text when there is no room for whole words, and the names of a donut chart have more room.
92. The error of a single option in a radio or checkbox group has its warning sign.
93. After `fui:saved`, a reset goes back to the saved values in all components, and files that were saved stay.
94. The save bar no longer hides a change when somebody else has saved another value first, and still knows unsaved changes when the browser blocks storage.
95. Components start and stop when a script changes their parts or attributes in place, as Turbo and htmx do.
96. Code that did not arrive because the connection was lost is loaded once it is back, also for sorting, dragging and swiping.
97. Two quick moves on a board are both read out when the page draws them later.

### Fixed in React

1. Components follow a new `<Words lang>` without a reload. Autocomplete and SelectMenu keep working when their `id` changes.
2. Select and SelectMenu take a new `defaultValue` after a form action. Compare and Resizable keep working when their default changes.
3. Pages with many SelectMenus, PhoneInputs, DatePickers or fields with a character count render two to five times as fast. Small components such as KbdList no longer bring the code of the dialog along.
4. An open dialog no longer blocks a page that is loading again, and `autoFocus` works on the page after it. When `<Activity>` hides a page with an open menu or panel, `onOpenChange` says that it closed as soon as the page returns.
5. A field that was invalid before React took it over says why. A Button that gets its `copy` text later keeps the focus.
6. Every optional prop accepts `undefined`, so the types work with `exactOptionalPropertyTypes`.
7. A table inside the details of a row no longer changes the selection of the outer table.
8. A select menu that is removed from a page no longer logs an error.
9. A Calendar or DateButton follows a new `size` in its title, Tooltip a new `openDelay` and Popover a new `narrow`.
10. A Carousel stays on the `index` that you set: when somebody swipes and you keep the index, it goes back. `onIndexChange` no longer repeats an index that you have set yourself, and quick presses no longer send it back and forth on a slow page.

## 0.1.0 (2026-12-25)

The first version on npm. One plain number from here on, without previews.

Everything is in one package, `formafui`, in place of `@forma-ui/core`, `@forma-ui/react` and `@forma-ui/tailwind`. In your code, replace `@forma-ui/react` with `formafui/react`, `@forma-ui/tailwind` and `@forma-ui/core` with `formafui`, and remove the override and the archives from your `package.json`. The attributes, variables and events keep their names.

1. `bunx formafui init` adds Forma to a project and writes the import into the stylesheet that imports Tailwind. `bunx formafui install` puts the `fui` command on your computer.
2. `@import 'formafui';` is one line for the Tailwind CLI and for Vite. The long `@layer` line is gone: Forma always comes after the reset of Tailwind and before its utilities. With PostCSS, import `formafui/full.css`.
3. A page without a build step needs two addresses and no installation. The package has the ready-made files in `forma/`.
4. A date range with one locked date lets you choose the other one. Before, both were locked. The calendar refuses days that make no valid range with the locked date, and Clear empties only the date that is free.
5. A composer without a stop button no longer fails with a call stack error when it is busy.
6. A select menu works again after the browser restores a saved copy of the page, as Turbo and htmx do for the Back button.
7. Long tables respond at once. Checking a row or opening a row menu made Chrome style every cell again. In a table with 1,000 rows, it now styles about 60 elements in place of 19,000.
8. `fui build`, `fui check` and the Tailwind import read every text file below a folder that you name with `-i` or `@source`, also in `vendor`, `dist` and `node_modules`. A template that is not UTF-8 no longer stops the build.
9. They also find component names in bound attributes, conditions, joined strings, lazy React imports, Rails `data:` hashes and `dataset` properties. When a name cannot be read, a warning gives the file and the line.
10. The Tailwind CLI prints how many components and files it found, and every build warns when it finds none. `fui check` reports the same warnings as the build.
11. `fui build` reads templates on several threads, which makes large projects about four times as fast.
12. React: a dialog, sheet, palette or menu that is open when `<Activity>` hides its page no longer stays behind and blocks the next one. Dialogs open again with their page.
13. React: components leave a part in `<Suspense>` alone until React has hydrated it. What somebody typed or ticked there in the meantime is kept.

## Before npm

### Preview 5

1. Select All handles empty and disabled groups. Date ranges respect locked fields. Calendar navigation keeps a focusable day when changing months or years. Dropdowns reconnect when you replace the panel.
2. The Tailwind plugin follows local stylesheet imports and explicit template globs. Both CSS build paths protect existing assets. If an asset conflicts, move the existing file or choose another output directory.
3. Watch mode recovers when a source directory disappears and returns. Commented HTML no longer adds styles or behavior. Field and Table ship less JavaScript, and shared modules reuse one export helper.
4. `fui check` flags unresolved dynamic component names and missing Copy button markers. Use `--help --json` with any command.
5. Copied examples keep their actions inside the example. Search finds public guide helpers offline and opens the correct component for exact CSS variable names in the catalog.
6. Accessibility checks wait for the requested preview to mount and identify the section if it fails.

### Previews 1 to 4

**For projects using Forma**

1. The catalog opens in Tailwind mode on a first visit. HTML and React remain available, and the catalog remembers the choice.
2. The [native CLI](README.md#the-fui-command) builds `forma.min.css` and `forma.min.js` from your templates or Tailwind sources. Run `fui build -i ./sources/styles.css -o ./public/` and add `--watch` during development. Keep your existing `data-fui` markup.
3. Standalone HTML projects can replace their entire `forma/` directory with the one in the ZIP. Existing stylesheet and script URLs still work. React 19 projects can continue using `@forma-ui/core/styles.css`.
4. The three package archives, standalone ZIP and offline documentation ZIP share a version. Verify downloads against `SHA256SUMS` before distribution.
5. Tailwind projects can prefix utilities, reset the color palette and use strict TypeScript stylesheet imports. The scanner recognizes components destructured from React namespace imports.
6. Copied Tailwind examples preserve the widths of phone navigation bars and individual statistics.
7. The optional Tailwind package provides theme utilities and state variants. Existing CSS commands still work. The package forwards `fui build` to the installed native CLI.
8. Find examples offline with `fui search` and `fui docs`. Run `fui check` with your usual inputs to inspect a build without writing files. [Coding agent support](README.md#offline-examples-and-coding-agents) includes a versioned JSON catalog, Markdown for each example and an optional project skill.

**For contributors**

Edit component styles in `packages/core/tailwind/`. Run `bun run build:styles` to regenerate the plain CSS modules. The development server also does this when you edit a component stylesheet.
