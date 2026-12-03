# Shared Daily Planner — Design System & UI Rules

## Aesthetic Direction
- **Character**: Minimalist, warm, cozy, elegant, modern, romantic without excessive decoration. Feels like a quiet digital sanctuary shared by two people.
- **References**: Notion, Linear, warm editorial journals, modern lifestyle dashboards.

## Color Palette
- **Background (`canvas`)**: `#FAF8F5`
- **Primary (`terracotta`)**: `#C98275` (hover `#B56E61`, soft `#DFABA2`)
- **Secondary (`sage`)**: `#A8B5A0` (dark `#8C9B83`, light `#D3DDD0`)
- **Accent (`blush`)**: `#E8C5C1` (soft `#F5E6E4`)
- **Text (`ink`)**: `#393633` (muted `#736D67`, subtle `#9E9790`)
- **Card (`card`)**: `#FFFFFF`
- **Muted Surface (`muted`)**: `#EDE9E3`
- **Hairline Border (`border`)**: `#E6E0D8`

## Typography & Layout Rules
- **Body**: `Plus Jakarta Sans` — clean, crisp, legible for tasks, schedules, and notes.
- **Editorial Accents**: `Instrument Serif` — used sparingly for greetings, memory titles, and page headings to evoke warmth.
- **Radii**: `rounded-xl` (12px) for inputs/buttons, `rounded-2xl` (16px) for cards, `rounded-3xl` (20px) for feature modals and hero panels.
- **Elevation**: Subtle warm shadows (`shadow-soft`, `shadow-card`) paired with `1px solid #E6E0D8` borders.
- **Motion**: Gentle fade-up transitions, micro heart-pop on task appreciation, smooth hover states.
- **States**: Always provide skeleton loaders, thoughtful empty states, and clear toast/inline feedback.
- **Anti-patterns**: Avoid neon colors, heavy gradients, excessive heart motifs, cramped cards, or horizontal overflow on mobile.
