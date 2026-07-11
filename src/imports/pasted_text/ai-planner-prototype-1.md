Improve and extend the existing AI Planner for Developers prototype.

The product is an AI planner for programmers that integrates with the IDE, reads the project codebase, understands files, modules, functions and dependencies, and helps the developer organize work around the code.

The main goal:
Make the prototype more interactive, more beautiful, more polished and closer to a real working product. The interface should feel like a real developer tool, not just static dashboard screens.

Keep the visual style:
Dark Matrix-inspired retro tech aesthetic, but modern and readable.
Use:
dark graphite background,
dark panels,
neon green accents,
soft green glow,
terminal-inspired details,
subtle binary 0/1 background patterns,
thin borders,
clean cards,
IDE-style code panels,
modern SaaS dashboard layout.

Do not overuse the Matrix theme. The product must still look professional, usable and production-ready.

Main improvement task:
Make all screens feel connected and clickable. Add realistic interactions, active states, hover states, modals, side panels, dropdowns, tabs, filters, empty states, loading states and success states.

Build a clickable prototype with clear user flows.

Important:
All main buttons should look functional and have a clear result after clicking.
Navigation items should lead to the correct screens.
Cards should be clickable.
Tasks should open detailed views.
Files should open code view.
Architecture nodes should open module details.
Code annotations should open notes.
AI search results should open exact places in code.
Creating a task from code should be shown as a complete flow.

Add or improve these core user flows:

Flow 1. Create a task from the dashboard
User clicks “New task”.
Open a modal or right-side drawer.
User enters a big task:
“Add push notifications”
AI analyzes the project.
Show loading state:
“Analyzing codebase…”
“Finding related modules…”
“Generating subtasks…”
Then show result:
task created,
6 subtasks generated,
related files found,
recommended starting point shown.
After confirmation, navigate to the task detail page.

Flow 2. Create a task directly from code
This is one of the most important flows.
In the IDE/code view, user selects several lines of code.
A small floating action menu appears near the selected code:
“Create task”
“Add note”
“Ask AI”
“Find related files”

When user clicks “Create task”:
open a side panel called “Create task from selected code”.
The panel should show:
selected file name,
selected function,
selected code snippet,
AI explanation of what this code does,
suggested task title,
suggested subtasks,
related files,
risk level,
priority,
button “Create linked task”.

After clicking “Create linked task”:
show success state:
“Task created and linked to NotificationService.kt”
Then show the new task in the right AI Planner panel and in the main task list.

Flow 3. Add a sticky note to code
In the code view, user clicks a line or selected code fragment.
A small button appears:
“Add code note”.

Open a compact note composer:
note text field,
priority selector,
status selector,
tags,
linked task selector,
button “Save note”.

After saving:
show a small sticky-note marker directly next to the code line.
The marker should be clickable.
When clicked, it opens the note popover with:
note text,
file path,
line number,
linked task,
author,
date,
status,
button “Open in notes”.

Example note:
“Check if token is duplicated after repeated login.”

Flow 4. AI search by natural language
On the AI Search screen, user enters:
“Where is token validation checked?”

Show a loading state:
“Searching semantically across codebase…”
Then show results:
AI summary at the top,
relevant files,
relevant functions,
code snippets,
linked notes,
linked tasks,
confidence score,
button “Open in code”.

When user clicks a search result:
navigate to Code View,
open the correct file,
highlight the relevant lines,
show the related note/task in the right panel.

Flow 5. Architecture graph interaction
On the Architecture page, make every module node clickable.
When user clicks a module, for example “Notifications”:
highlight the node and connected edges,
open the module details panel on the right.
The panel should show:
module purpose,
files inside,
dependencies,
active tasks,
linked notes,
technical debt warnings,
risk level.

Add filters:
show all modules,
show only modules with active tasks,
show high-risk modules,
show modules with code notes,
show recently changed modules.

Flow 6. Task detail interaction
On the task detail page, make the task feel like a real workspace.
Add:
status dropdown,
priority dropdown,
deadline picker,
assignee selector,
subtask checklist,
related files section,
AI recommendations,
activity feed,
comments or notes section.

Each subtask card should be clickable.
When clicked, it opens subtask details:
description,
checklist,
linked files,
linked code snippets,
notes,
AI explanation,
button “Open related code”.

Add clear states:
not started,
in progress,
blocked,
review,
done.

Flow 7. Files and dependencies interaction
On the Files page, make file rows clickable.
When user clicks a file:
open file details panel.
Show:
file purpose,
module,
classes/functions inside,
linked tasks,
linked notes,
where this file is used,
dependencies,
risk score,
button “Open in code”.

Add filters and sorting:
module,
file type,
number of linked tasks,
number of notes,
risk,
last updated.

Flow 8. Notes page interaction
On the Notes page, make notes more useful.
Add:
filters by module,
file,
task,
priority,
status,
author.
Add search field.
Each note card should be clickable.
When clicked, show note details:
text,
linked code location,
linked task,
code snippet,
comments,
status,
button “Open exact place in code”.

Add note statuses:
open,
needs review,
resolved,
archived.

Flow 9. Timeline interaction
On the Activity / Timeline page, show project history.
Every activity item should be clickable.
Examples:
task created,
subtask completed,
note added,
file linked,
AI recommendation accepted,
architecture map updated.
Clicking an item should open the related task, note, file or code place.

Flow 10. Onboarding / First sync interaction
Improve onboarding.
Show a step-by-step flow:
Connect IDE
Select project
Index codebase
Build architecture map
Create first AI task
Start working

Add realistic progress states:
“Scanning 214 files…”
“Detecting modules…”
“Building dependency graph…”
“Indexing code embeddings…”
“Ready to plan tasks.”

After onboarding, navigate to Dashboard.

Add more functional UI components:
Global search bar
Command palette
Notifications dropdown
User profile menu
Project selector
Settings modal
Keyboard shortcut hints
AI assistant side panel
Breadcrumbs
Toast notifications
Confirmation dialogs
Empty states
Loading states
Success states
Error states

Add a command palette:
Shortcut label: Ctrl + K
Commands:
Create task
Search code
Open architecture map
Add code note
Show active tasks
Sync with IDE
Open settings

Add AI assistant side panel:
It should be available from several screens.
The panel should include:
chat input,
suggested prompts,
current context,
related files,
related tasks,
AI answer block.

Example AI prompts:
“Explain this file”
“Find risky places”
“Break this task into steps”
“Show files related to notifications”
“Create task from this code”
“Find all TODO-like notes”

Make the product feel more alive:
Use polished spacing,
better hierarchy,
clearer buttons,
better icons,
better card layout,
more realistic sample data,
active selected states,
soft animations,
glowing focus states,
clean empty states,
beautiful graph visualization,
readable code snippets,
professional dev-tool UI.

Use this sample project data:
Project name: Planify

Modules:
Auth
Meetings
Notifications
Payments
Profile
Core
Network
Storage
UI
Domain
Data

Files:
AuthService.kt
TokenInterceptor.kt
SessionManager.kt
MeetingService.kt
NotificationService.kt
PushTokenHandler.kt
NotificationSettingsScreen.kt
PaymentsRepository.kt
ProfileViewModel.kt
NetworkClient.kt
AppNavigation.kt
MeetingInfoViewModel.kt

Example big task:
Add push notifications

Generated subtasks:
Find current notification infrastructure
Add push token storage
Send push token to backend
Handle incoming notifications
Add notification settings screen
Check permissions and edge cases
Test notification flow

Example code note:
“Check if token is duplicated after repeated login.”

Example AI search query:
“Where is token validation checked?”

Example AI answer:
“Token validation is mainly handled in AuthService.kt, TokenInterceptor.kt and SessionManager.kt. There is also a linked note warning about refresh token edge cases.”

Add prototype interactions:
Dashboard → New task modal
Dashboard task card → Task detail page
Task detail subtask → Subtask drawer
Task related file → Code view
Code view line marker → Note popover
Code view “Create task” → Create task from code drawer
AI Search result → Code view with highlighted lines
Architecture node → Module details panel
File row → File details panel
Note card → Note details panel
Activity item → Related object
Onboarding finish → Dashboard
Sidebar items → Correct pages

Make buttons visually clickable:
primary button,
secondary button,
ghost button,
danger button,
icon button,
floating action button,
small inline action button.

Make component states:
default,
hover,
active,
selected,
disabled,
loading,
success,
error.

Add microcopy to make the interface understandable:
“Linked to 4 files”
“AI found 6 related places”
“This note is attached to line 42”
“Create task from selected code”
“Open exact code location”
“Recommended starting point”
“High-risk dependency”
“Codebase synced 2 minutes ago”

Final result:
Create a polished, interactive, clickable Figma prototype of an AI-powered developer planner integrated with IDE.

The prototype should clearly show how a developer:
connects a project,
sees architecture,
creates a big task,
gets AI-generated subtasks,
opens related files,
creates tasks directly from code,
leaves sticky notes on code lines,
searches the codebase with natural language,
and tracks progress until the work is done.

The app should feel like:
Notion + Jira + AI code search + IDE plugin,
but designed specifically for developers.
