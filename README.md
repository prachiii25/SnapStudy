# SnapStudy

SnapStudy is a React and Vite study app with Gemini-generated study guides, quick quizzes, and a mastery path for each topic.

## Credits

Prachi Chaurasia’s fork builds on [SnapStudy by Debangshu Sarkar and Jaidev Basandrai](https://github.com/debangshuuu/SnapStudy). Changes in this fork include the server-side Gemini integration, quiz scoring fixes, Framer Motion animations, and Vercel routing for direct links.

## Local development

1. Run `npm ci`.
2. Set `GEMINI_API_KEY` in an untracked `.env.local` file.
3. Run `npm run dev`. Vite forwards `/api/gemini` to the same handler that runs on Vercel.

Run `npm run lint` and `npm run build` to check changes.

## Vercel

Import the fork as a Vite project and set `GEMINI_API_KEY` in the Vercel environment for each deployment that needs AI features. Remove any old `VITE_GEMINI_API_KEY` setting and rotate the key if it was used in a public client build. The checked-in rewrite serves `index.html` for direct links such as `/study` and `/quiz` and keeps requests under `/api/` on the API routes.
