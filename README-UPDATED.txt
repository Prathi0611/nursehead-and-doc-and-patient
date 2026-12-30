BLUECHIP HEALTHCARE - REDESIGNED FRONTEND (v21)

Design
- Public website: clinical teal and navy, flowing hero and sign-in backgrounds, scrolling services ticker.
- Staff and patient portals: a plain record-style layout. Hairline borders, square corners,
  no shadows or gradients, text-only navigation with a rule marking the active section,
  and small uppercase table headers.
- Font: Source Sans 3 for text, Source Code Pro for figures and codes.
- All decorative icons removed. The icon library is no longer a dependency.

Help assistant
- "Help" in the top bar of every portal opens a help panel.
- It answers questions about using the portal, step by step, using only the topics for the
  signed-in role. It does not give medical advice.
- Questions about medical matters receive a safety message that directs the user to their doctor.
- Questions about tasks handled by another role say which portal does that task.
- The answers come from src/help/helpGuide.js. Edit that file to change or add topics.
- This is a guided assistant, not a live language model. Connecting a live AI service would
  require a server-side component, so that the API key is never placed in the browser.

Screens
- Homepage with a searchable doctor directory and the visit timeline.
- Sign in, with demo role buttons. Patient registration.
- Admin, doctor, nurse, front desk and patient portals with their existing features.

Run locally
1. Install Node.js (LTS).
2. Open this folder in VS Code.
3. Run: npm install
4. Run: npm run dev
5. Open the local URL printed by Vite.

Notes
- Authentication is still demo localStorage authentication. It is not connected to a backend.
- Photos and the IBM/Source fonts load from the internet. Without a connection, images appear
  blank and the system font is used.
- Doctor names, fees and department details are demonstration content. Replace them with verified
  hospital information before deployment.

Accessibility review (v4)
- Every form field has an accessible name. Fields that had only placeholder text now carry an aria-label.
- Skip-to-content link on the homepage and in every portal.
- The help panel takes keyboard focus when opened.
- Stale font link removed from index.html; fonts load from index.css only.
- Text contrast checked against WCAG 4.5:1 in light and dark modes (all pass).
- Checked at 375px width: no horizontal scrolling, no runtime errors.

Portal redesign (v5)
- Portal interior changed to a light layout: a centred pill navigation, a "Hi, <first name>!"
  greeting above each screen, and soft rounded white cards.
- Accent colour is now blue, across the portals and the public site.
- Sidebar removed. On phones the navigation becomes a scrollable row, and Help moves into the account menu.
- Stat cards: quiet label, large figure, optional chart area. No icons or gradients.

Bed and duty modules (v6)
- Admin: Bed Management tab. Searchable bed list with ward and status filters, per-bed details
  (patient, admission, allocated by, rate, notes and activity history), status changes,
  discharge, and adding new beds. The Overview bed list also opens the same details.
- Nurse: Bed Allocation tab. Shows today's duty roster set by the doctor, allocates an available
  bed to a patient, discharges patients, and marks cleaned beds as ready.
- Doctor: Nurse Duty tab. Shows each nurse's vitals recorded, care tasks done and open, beds
  allocated and last action. Assign a nurse's date, shift times, ward and instructions, and remove duties.
- Every bed action is written to the bed activity log with the staff member's name and time.
- Demo data saved in this browser before v6 does not include the new beds or duties.
  Use "Reset demo" in the account menu to load them.

Bed selection map (v7)
- Bed allocation is now chosen on a ward map in the style of a seat-selection chart.
  Available beds are outlined and can be clicked. Occupied beds are grey. ICU beds have a gold outline.
  Beds being cleaned or under maintenance are amber or rose. The selected bed is solid green.
- Admin Bed Management has a read-only floor view. Clicking a bed opens its details.

Departments, beds and connected portals (v8)
- Each bed belongs to a department. Department occupancy on the Admin Overview is calculated
  from the beds, so it stays correct when beds are allocated or discharged.
- Admin Bed Management can add a single bed or a whole block (for example GW-109 to GW-112),
  with department, ward, type and rate.
- Duty rosters in the Doctor's Nurse Duty screen choose the ward from the hospital's departments.
- Changes made in one portal appear in other portals open in the same browser. For example,
  a bed allocated by a nurse shows as Occupied on the admin screen straight away.
- More beds are included in the sample data (22 in total across ICU, general wards,
  neurology, emergency observation and private suites).

AI help assistant (Gemini or Grok)
- The assistant runs on the server, so the API key is never sent to the browser.
- It answers using the portal guide only. It does not give medical advice, and it does
  not receive patient records. If the AI cannot answer, the guide answers instead.

Setup (Windows PowerShell, in the project folder):
1. Get a key from Google AI Studio (Gemini) or the xAI console (Grok).
2. Set the key for this window only:
     $env:GEMINI_API_KEY = "paste-your-key-here"
   or, for Grok:
     $env:XAI_API_KEY = "paste-your-key-here"
   Optional model names: $env:GEMINI_MODEL = "..."  /  $env:GROK_MODEL = "..."
   (Model names change over time. Use the current names shown in the provider's console.)
3. Run: npm install
4. Run: npm start        (builds the portal and starts the server)
5. Open http://127.0.0.1:8787

Development: run "npm run server" in one terminal and "npm run dev" in another.
Vite forwards /api requests to the server.

Keep API keys out of the project files and out of chat messages. Set them in the terminal only.
For a public website, the server must run behind HTTPS on a hosting service, and the key must
be stored in that host's secret settings.

Saved data and AI setup (v9)
- Beds saved in this browser from earlier versions are updated automatically. Statuses and
  patients are kept, and the new sample beds are added. Beds created by staff are kept too.
  Department occupancy is calculated from the beds.

AI setup, simplest method (no terminal variables needed):
1. In the project folder, copy the file ".env.example" and rename the copy to ".env".
2. Open ".env" in Notepad and paste your key after GEMINI_API_KEY= (or XAI_API_KEY= for Grok).
   Save the file.
3. In a terminal in the project folder, run: npm install   (first time only)
4. Run: npm start
5. Open http://127.0.0.1:8787 and press Help. The panel shows "Answers by Gemini" when it is ready.

Keep the .env file private. It is listed in .gitignore so it will not be uploaded to GitHub.

Admin changes (v10)
- The Departments list and its Add Department dialog are removed from the admin Overview.
- Bed Management no longer uses departments. Beds are grouped by ward.
- Bed details open centred on screen, on top of the whole page, and always fit the window.
- The doctor's Nurse Duty screen picks the ward from the wards that exist in the bed list.

Bed stays and bed charges (v11)
- Every admission is recorded as a stay with its exact admission time.
- Discharging a patient (from the nurse's Bed Allocation screen, the admin bed details, or by
  changing an occupied bed's status) closes the stay and adds a bed-charge bill to the patient's
  bills. The charge is the number of days stayed (any part of a day counts as a full day, minimum
  one day) multiplied by the bed's daily rate.
- Patients see a My Stay tab with their current bed, the time admitted, days so far and the charge
  so far, plus a table of past stays with the bed charge and bill status.
- The bed charge appears on the patient's Bills & Receipts tab, where it can be paid as with any bill.
- Meera Iyer, Rohan Verma and Kabir Malhotra have sample admissions to test with.
- Existing saved data gets stays for any occupied bed when the app loads.

Groq chatbot (v12)
- Groq is now the default AI provider. If GROQ_API_KEY is not set, Gemini or Grok is used instead.
- Visitor chat: a "Chat with us" button on the homepage. It answers general questions about
  registering, booking, departments, paying bills and the portal. It cannot see patient records.
- Staff Help panel: uses the same Groq connection, and answers using the portal guide for the user's role.
- Visitor questions are limited to 20 per minute per visitor, so the Groq key cannot be drained.

Setup:
1. Create a free key at console.groq.com (API Keys).
2. Copy ".env.example" to ".env" in the project folder.
3. Paste the key after GROQ_API_KEY= and save.
4. Run: npm install (first time only), then npm start.
5. Open http://127.0.0.1:8787.

The default model is llama-3.3-70b-versatile. Groq changes its model list over time. If replies
fail with a model error, check the current model names in the Groq console and set GROQ_MODEL.

Chatbot scope (v14)
- The chatbots answer only about BlueChip Healthcare, its website and its portals.
- Off-topic requests (for example general knowledge, coding, weather, or other companies) get a standard refusal.
- Attempts to change the bot's role or reveal its rules are refused in the same way.
- Scope rules are in server/scope.js. Edit the refusal text there.

Care workflow, monitoring and payments (v15)
- Nurse: Assigned Tasks tab shows tasks from the doctor, the patient's details (age, blood group,
  phone, bed, latest vitals) and the doctor's instructions. The nurse presses Start task, then
  sends a report with a bed decision (continue care, assign a bed, or discharge planning).
- Doctor: Nurse Tasks & Reports tab assigns a care task to a named nurse and shows the reports
  that come back, with the bed decision.
- Vitals: "Heart Rate" is now "Pulse (beats per minute)". Weight (kg) is recorded and shown.
- Admin: Staff Monitoring shows each doctor's appointments and tasks, and each nurse's shift
  today, vitals, open tasks, reports sent and beds allocated.
- Admin: Patient Payments shows, for each patient, bed charges, medical and other charges,
  amounts paid and outstanding, and paid amounts by payment type.
- Care task rows are aligned in a fixed two-column layout.
- Chatbot: complex questions about a doctor's decisions or a patient's care plan get the front
  desk contact: +440-9757-343.
- Limitation: each bill is paid in one payment. Part-payments are not yet recorded separately.

Reports and billing changes (v16)
- Nurse care reports no longer include a bed choice. The nurse writes the report and sends it.
- The doctor reads each report on a receipt-style page, and records the bed decision there
  (Keep in current care, Assign a bed, or Ready for discharge).
- Admin has one Billing Reports tab. It shows each patient's bed and medical charges and payments
  by type, with a Receipt button on every bill that opens the same receipt the patient sees.
  The CSV export is kept on the same tab.

BlueChip Healthcare branding (v17)
- The name "BlueChip Healthcare" and the BlueChip Healthcare logo replace MedCare everywhere the name is shown:
  website, sign-in and registration pages, portal headers, receipts and care reports, chat assistants,
  browser tab title and icon.
- Logo files are in the public folder: bluechip-logo.png (full logo) and bluechip-mark.png (symbol only).
  Replace these files to change the logo.
- Demo login emails still use @medcare.hospital, and the saved-data key is unchanged, so existing saved
  data keeps working. Tell us if you want the email domain changed too.

Admin corrections (v18)
- Add Account: the department is picked from a scrollable list of departments, and new departments
  can be added from the same dialog. The five default departments are Cardiology, Neurology,
  General Medicine, Emergency & OPD and Dental.
- Add Account inside a role tab (Doctor, Nurse, Receptionist, Patient, Admin) creates only that role.
- Every user shows an ID. New IDs are numbered after the highest existing ID for that role.
- Add beds: ward is chosen from a list, or a new ward can be typed. The bed type follows the ward.
  The bed numbers preview appears once a prefix is entered.
- Billing Reports: search patients by name. Pressing Receipt opens the receipt beside the list.

Front desk, booking and patient records (v19)
- Booking time slots: 09:00 AM to 05:00 PM in 30-minute slots (14 slots). A slot can hold one patient
  per doctor per date. Booked slots are shown as "(booked)" and cannot be selected.
- Booking dates start from today. Past dates cannot be selected or booked.
- Front desk registration: name, email, a 10-digit phone number and age are required. The phone number
  must be exactly 10 digits, and a phone number already used by another patient is refused.
- Front desk walk-in visits: the time is chosen from the free slots. The patient must have a 10-digit
  phone number on record before a visit can be booked.
- Patient portal: "Upload Old Records" accepts up to 6 photos at a time, each with a description.
  Photos are compressed in the browser and stored with the other demo data.
- Doctor portal: "Patient Uploads" shows every uploaded record by patient, with photos that open full size.
- Browser storage is limited to about 5 MB. If there is not enough room, the upload is refused with a message.

Patient record uploads on the server (v20)
- Old records uploaded by patients are now saved on the hospital server, in the data folder
  (records.json and the record-files folder). Doctors see them from any computer, not only the
  computer where the patient uploaded them.
- The server must be running (npm start) for uploads and for the doctor's Patient Uploads tab.
- Each upload can hold up to 6 photos. Each photo is limited to 4 MB after compression.
- The records are not yet protected by a login. Anyone who can reach the server could read them.
  Before real use, add sign-in to the records routes in server/index.js.
- The data folder is listed in .gitignore, so uploaded records are not committed to GitHub.
