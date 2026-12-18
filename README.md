# FastSerial

**Share your problem. See the right doctor. Fast.**

In Bangladesh, getting a *serial* to see a doctor still means helplines, phone calls and word of mouth. With FastSerial, patients describe their problem in Bangla or English, AI suggests the right kind of doctor, and the serial is booked in a few taps and paid from their phone balance through **Applink**.

**Live app: [fastserial.vercel.app](https://fastserial.vercel.app)**

| Say what's wrong | See who has serials | Find one nearby | Read and book |
|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/home.png" width="200" alt="Home page with a problem typed in Bangla, and Voice and Search buttons"> | <img src="docs/screenshots/doctor-list.png" width="200" alt="Three kidney doctors with the serials left on each day"> | <img src="docs/screenshots/map.png" width="200" alt="Map of Dhaka with numbered pins for doctors"> | <img src="docs/screenshots/doctor.png" width="200" alt="A doctor's details with free days, patient reviews and a booking button"> |

## Team

**Team Ithaca** · AppQuest 2.0, Inter-University track

Theme 2: Human Potential, Health & Society · Category 04: Healthcare, MedTech & Longevity

## The problem

- **Uneven distribution.** Most patients go to a few famous doctors and can wait months for a serial, while good new doctors go unnoticed.
- **Who to rely on?** Patients mostly depend on one or two opinions from friends and family.
- **Which doctor?** Cardiologist or nephrologist? Close to home? Low fee? Many patients end up guessing.

## What FastSerial does

- **Understands the problem in your own words.** Type or speak in Bangla or English. FastSerial AI picks the kind of doctor and sets the filters for day, time, distance and fee.
- **Shows serials, not time slots.** Every doctor shows how many serials are left each day, on a list and on a map.
- **Shows reviews from patients with the same problem.**
- **Takes care of the rest by SMS,** so patients don't need internet after booking.

## How we use Applink

FastSerial uses four Applink services:

| Applink service | What it does in FastSerial |
|---|---|
| **CaaS** | Takes one payment from the Banglalink balance for a booking. The serial is given only after Applink tells our server that the money arrived. |
| **SMS** | Sends the booking, the reminder, the waitlist offer and the review request, and receives patients' replies on 21213. |
| **Subscription** | Runs FastSerial Plus. The serial is given when Applink confirms the subscription. Our server stops it when the Plus period ends. |
| **OTP** | Proves the phone number is the patient's own. Typing the code starts FastSerial Plus. |

### Two ways to pre-book

| | FastSerial Plus | Pre-book only |
|---|---|---|
| Pay now | ৳97 | ৳14 |
| Discount | ৳100 | ৳50 |
| Applink service | OTP + Subscription | CaaS |
| SMS features | Yes | No, the serial is shown on screen |

What the patient pays now also counts towards the doctor's fee. Plus members can book more serials for ৳14 each. These are our launch prices; see [What is real today](#what-is-real-today).

### What FastSerial Plus patients can do by SMS

| When | What happens |
|---|---|
| Right after booking | The patient gets the serial number, the address and what is left to pay at the chamber. |
| Early reminder | A reminder arrives with the estimated time for their serial. |
| Cancel appointment | They text `serial cancel 1` to 21213. The serial is free again at once. |
| Someone else cancels | Patients with a later serial are offered the earlier one. The first to text `serial switch 1` gets it. |
| Requesting a review | We ask for a review. They text `serial Rahim 5 Very kind doctor`, and it appears on the doctor's page. They can write `hide` instead of their name. |

The number in `cancel 1` and `switch 1` belongs to that booking, and the patient gets it by SMS.

## How it is built

```mermaid
flowchart LR
    P["Patient's phone"] --> W["Website<br/>Next.js on Vercel"]
    W --> AI["FastSerial AI<br/>Supabase function + OpenAI"]
    W --> DB[("Database<br/>Supabase, PostgreSQL")]
    W --> S["Booking server<br/>Node.js on Azure"]
    S --> DB
    S <--> A["Applink<br/>CaaS, SMS, Subscription, OTP"]
    A <--> P
```

- **Why a separate booking server?** Applink only accepts requests from a registered, fixed internet address. This server is also the only place that holds our Applink key.
- **The last serial can't go to two people.** The database locks that doctor's day while it gives out a serial.
- **Nobody is charged twice by a double tap.** The second tap gets the first booking back.
- **Reliable AI.** It only picks from allowed values, our server checks every one, and conversations are not saved.
- **Patient data is private.** The website's public key can read doctors, reviews and the number of serials left, but not patients or bookings.

### Project folders

| Folder | What is inside |
|---|---|
| [`frontend/`](frontend) | The website: search, doctor list, map, reviews and booking screens |
| [`backend/`](backend) | The booking server. Applink calls are in [`src/applink/`](backend/src/applink); bookings and SMS features are in [`src/booking/`](backend/src/booking) |
| [`supabase/`](supabase) | The database tables, the sample data and the AI function |

Every SMS we send is written in one file: [`smsTexts.ts`](backend/src/booking/smsTexts.ts).

## What is real today

**Tested with the real Applink on a real phone:**
- A CaaS payment, made from our server
- A complete FastSerial Plus booking in the live app: code, subscription, serial and SMS
- The reminder, cancelling, and a review by SMS
- Switching to an earlier serial by SMS

**Sample data:** the 17 doctors, their 136 starting reviews and part of the booked serials are made up for the demo.

**Prices:** ৳97 and ৳14 are our planned launch prices, including mobile tax. During testing Applink charges less: about ৳1.39 a day for Plus and ৳2.78 per booking. The app shows this on the pay button.

**Coming next:** a follow-up chat with the doctor, and AI that matches patients to doctors by reading the reviews.

## Run it yourself

The practice mode sends no real SMS and moves no real money. But the webapp does. 

**You need:** Node.js 22 or newer, the [Supabase CLI](https://supabase.com/docs/guides/cli), and a free Supabase project. An OpenAI key is needed only for the AI search.

**1. Database.** From the project folder:

```bash
supabase link --project-ref <your-project-ref>
supabase db push --include-seed
```

**2. AI search (optional).**

```bash
supabase secrets set OPENAI_API_KEY=<your key> OPENAI_MODEL=gpt-5.4-mini
supabase functions deploy agent-message --no-verify-jwt
```

**3. Practice Applink.** This is the local test server from Applink's official [Applink as a Skill](https://github.com/hSenidMobileCPaaS/Applink-as-a-Skill):

```bash
git clone https://github.com/hSenidMobileCPaaS/Applink-as-a-Skill.git
node Applink-as-a-Skill/scripts/mock-applink.mjs --port 8089
```

**4. Booking server.** In a second terminal, copy `backend/.env.example` to `backend/.env`. Set `PORT=3001`, a callback secret of at least 8 characters, and your Supabase address and secret key. Keep `APPLINK_MODE=practice`. Then:

```bash
cd backend
npm install
npm run build
npm start
```

**5. Website.** In a third terminal, create `frontend/.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your publishable key>
NEXT_PUBLIC_BOOKING_API_URL=http://localhost:3001
```

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000.

**In practice mode,** use any 11-digit number that starts with 019 or 014, and `123456` as the code. To see the error screens, use the code `000000` (wrong code) or `111111` (expired), or the number `01922222222` (not enough balance).

## Tools we used

- **AI tools:** Claude Code helped us to review the code. FastSerial AI runs on OpenAI's `gpt-5.4-mini`.
- **Applink:** the official "Applink as a Skill" plugin, for its code templates and practice server.
- **Open source:** Next.js, React, Tailwind CSS, MapLibre GL JS, Express, TypeScript, supabase-js, Caddy, and the Geist and Noto Sans Bengali fonts.
- **Map:** [OpenFreeMap](https://openfreemap.org), © OpenMapTiles, data from OpenStreetMap contributors.
- **Hosting:** Vercel, Microsoft Azure and Supabase.
