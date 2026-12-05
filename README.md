# BISE Paper Maker — AI Exam & Test Generator (Next.js + Gemini API)

A Vercel-ready Next.js application for teachers, schools, and academies to create authentic **BISE Lahore** (and other Punjab/Federal boards) examination papers for **9th, 10th, 11th, 12th, and 6th–8th / custom classes** using the **Google Gemini API**, with one-click **A4 PDF export** and crisp **Urdu Nastaliq & Bilingual** support.

## Features

- **BISE Lahore & Pakistan Boards Curriculum**: Built-in PCTB chapter lists for Class 9th, 10th, 11th, 12th, 8th, 7th, and 6th (Physics, Chemistry, Biology, Mathematics, Computer Science, English, Urdu, Islamiat, Pakistan Studies, Tarjuma-tul-Quran, General Science) plus Custom Class/Subject/Topics support.
- **English, Urdu & Bilingual Mediums**:
  - **English Medium** (classic serif exam typography)
  - **Urdu Medium** (authentic RTL layout with `Noto Nastaliq Urdu` font)
  - **Bilingual (English + Urdu)** side-by-side just like official BISE Lahore board papers!
- **Exercise vs. In-Chapter Questions**: Choose Exercise-only (`مشقی سوالات`), In-Chapter/Additional-only (`اضافی / اندرونی سوالات`), or a customizable percentage mix, with optional source badges.
- **Full Marks & Pattern Control**:
  - Quick BISE Lahore presets (60 Marks Science, 75 Marks Math, 30 Marks Chapter Test, 20 Marks Class Test).
  - Configure MCQs, multiple Short Question blocks (`Attempt X out of Y`), and Long Questions with optional Part (a) Theory + Part (b) Numerical splits.
  - Real-time Total Marks calculation.
- **Interactive Paper Editor**: Click any question to edit inline, swap a single question with Gemini AI, add custom questions, or toggle the auto-generated **Answer Key & Marking Scheme**.
- **Dual PDF Export**:
  - **Download PDF**: Direct `.pdf` download preserving Nastaliq Urdu ligatures and A4 pagination.
  - **Print / Vector PDF**: Dedicated `@media print` A4 stylesheet for razor-sharp vector printing or browser Save-as-PDF.

## Deploying to Vercel

1. Push this repository to GitHub.
2. Import the repository on [vercel.com](https://vercel.com/new).
3. In **Environment Variables**, add:
   - `GEMINI_API_KEY` = your API key from [Google AI Studio](https://aistudio.google.com/apikey)
   *(Optional: users can also enter their own Gemini API key directly inside the app's **Gemini Settings** modal).*
4. Click **Deploy**.

## Local Development

```bash
npm install
cp .env.example .env.local
# Add your GEMINI_API_KEY to .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
