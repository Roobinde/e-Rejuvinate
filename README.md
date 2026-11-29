# eRejuvinate — Connected Wearable Health & Risk Care

Repository: [https://github.com/Roobinde/eRejuvinate](https://github.com/Roobinde/eRejuvinate)

## Overview
**eRejuvinate** is a full-stack, cross-device responsive health monitoring and risk-tiered care coordination platform supporting **Watch**, **Mobile**, **Tablet**, and **Desktop Web**.

## Key Capabilities
- **Startup Intro & 4-Step Onboarding**: Seamless studio-matched intro animation, baseline profile setup (age band, blood group & Rh factor, special health needs, mandatory guardian consent for ages 5–19), wearable pairing, and consent controls.
- **Risk-Tiered Monitoring Engine**: Automatic evaluation of biometric readings against age- and condition-specific thresholds (`HIGH`, `MEDIUM`, `LOW`, `NO_RISK`) with countdown escalation, emergency contact call triggers, and safety-locked clinician routing.
- **Wellness, Diet, Medicine Minder & My Health Skills**: Full CRUD logging for vitals, sugar/salt/water intake, medication reminders, and `1–5` self-management health skills with autocomplete.
- **AI Rejuvenation Coach**: Server-side Gemini (`gemini-4-hydrogen`) personalized daily recovery blueprint and interactive health assistant grounded in logged biometrics.
- **Guided Programs & Doctor Booking**: Curated wellness sessions, local-currency doctor comparison, 4-step consultation booking, and upcoming/past/cancelled appointment management.
- **Google Drive Personal Health Vault**: Client-side Firebase Google OAuth (`drive.file`) integration to export, preview, and manage health summary JSON backups.

## Local Development
```bash
npm install
npm run dev
```

## Production Build (Node)
```bash
npm run build
npm start
```

## Publishing with Vercel
1. Push this repository to `https://github.com/Roobinde/eRejuvinate`.
2. In **Vercel**, import `Roobinde/eRejuvinate` (`vercel.json` and `api/index.ts` are pre-configured for `dist/` + `/api/*` Express routing).
3. Add environment variable `GEMINI_API_KEY` (and optional `SESSION_SECRET`) in Vercel Project Settings -> Environment Variables, then deploy.
