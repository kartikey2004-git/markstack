# MarkStack

A unified creator workspace with visual canvases, blog publishing.

## Project Overview

MarkStack is a comprehensive productivity platform designed for developers and content creators. It provides an integrated environment for writing, visual thinking, and structured planning, combining multiple creative tools into a single cohesive workspace.

## Features

- **Markdown Editor with AI Integration** - Monaco-based editor with Google Gemini AI-powered structure conversion
- **Visual Canvas** - Drawing and diagramming capabilities using Excalidraw
- **Blog Publishing System** - Transform markdown documents into SEO-optimized blog posts
- **User Authentication** - Better Auth integration with Google OAuth support
- **Responsive Design** - Modern UI built with Tailwind CSS and shadcn/ui components
- **Dark/Light Theme** - Theme switching with smooth animations
- **Real-time Preview** - Live markdown preview with syntax highlighting
- **Drag & Drop** - Image upload support for markdown content

## Tech Stack

### Frontend

- **Next.js 16.1.6** - React framework with App Router
- **React 19.2.3** - UI library
- **TypeScript** - Type safety
- **Tailwind CSS 4** - Styling framework
- **shadcn/ui** - Component library
- **Lucide React** - Icon library

### Backend & Database

- **PostgreSQL** - Primary database
- **Prisma 7.5.0** - ORM and database toolkit
- **Better Auth** - Authentication solution

### Editor & Canvas

- **Monaco Editor** - Code editing capabilities
- **Excalidraw** - Virtual whiteboard/drawing canvas
- **next-mdx-remote** - MDX rendering
- **rehype-highlight** - Syntax highlighting

### AI Integration

- **@ai-sdk/google** - Google AI integration
- **ai** - Vercel AI SDK

### Additional Libraries

- **date-fns** - Date manipulation
- **nanoid** - Unique ID generation
- **react-dropzone** - File upload handling
- **sonner** - Toast notifications

## Project Structure

```
markstack/
├── src/
│   ├── app/                    # Routing only: pages, layouts, API route handlers
│   │   ├── (authentication)/   # Sign-in / sign-up
│   │   ├── (landing)/          # Public landing page
│   │   ├── (protected)/        # Signed-in app (editor, canvas) + its sidebar
│   │   ├── api/                # API routes (HTTP contract)
│   │   └── invite/             # Invite acceptance page
│   ├── modules/                # One folder per business domain
│   │   ├── auth/               # Better Auth setup, session helpers, sign-in UI
│   │   ├── blogs/              # Posts, access rules, slugs, invites, export, sync
│   │   ├── editor/             # Markdown editor UI, slash commands, formatting
│   │   ├── markdown/           # MDX rendering, rehype plugins, mermaid, read time
│   │   ├── canvas/             # Drawing canvases
│   │   ├── ai/                 # Gemini-backed "structure markdown"
│   │   └── landing/            # Marketing sections, top bar, footer
│   ├── common/                 # Domain-agnostic code: ui/ (shadcn), components/, hooks/, server/, utils/, config/
├── prisma/                     # Database schema and migrations
├── public/                     # Static assets
└── Configuration files         # Next.js, TypeScript, ESLint, etc.
```

### Module boundaries

Dependencies flow one way: `common` -> `modules` -> `app`. There are no barrel
(`index.ts`) files; import the file you need, for example
`@/modules/blogs/access`.

| Layer | May import |
| --- | --- |
| `common` | nothing outside `common` |
| `modules/ai`, `auth`, `canvas`, `markdown` | `common` |
| `modules/blogs` | `common`, `auth`, `markdown` |
| `modules/editor` | `common`, `blogs`, `markdown` |
| `modules/landing` | `common`, `auth` |
| `app` | everything |

ESLint (`no-restricted-imports` in `eslint.config.mjs`) enforces this table, so a
new cross-feature import fails `npm run lint`. Compose modules in `app/` instead.

## Getting Started

### Prerequisites

- Node.js 18+ or Bun
- PostgreSQL database
- Google Gemini API key (for AI features)

### Installation

1. **Clone the repository**

   ```bash
   git clone <repository-url>
   cd markstack
   ```

2. **Install dependencies**

   ```bash
   npm install
   # or
   bun install
   ```

3. **Set up environment variables**

   Copy `.env.example` to `.env.local` and configure:

   ```env
   # Database
   DATABASE_URL="postgresql://username:password@localhost:5432/markstack"
   NEXT_PUBLIC_BETTER_AUTH_URL=http://localhost:3000
   BETTER_AUTH_URL=http://localhost:3000

   GOOGLE_CLIENT_ID=""
   GOOGLE_CLIENT_SECRET=""

   # Google AI for markdown structuring
   GOOGLE_GENERATIVE_AI_API_KEY=your_google_gemini_api_key
   GEMINI_MODEL=gemini-2.0-flash-exp

   # Authentication (Better Auth)
   BETTER_AUTH_SECRET=your_secret_key
   BETTER_AUTH_URL=http://localhost:3000
   ```

4. **Set up the database**

   ```bash
   npx prisma migrate dev
   npx prisma generate
   ```

5. **Run the development server**

   ```bash
   npm run dev
   # or
   bun dev
   ```

6. **Open your browser**
   Navigate to [http://localhost:3000](http://localhost:3000)

## Usage

### Authentication

- Sign up using email/password or Google OAuth
- Protected routes require authentication

### Core Features

**Markdown Editor**

- Navigate to `/editor` to access the markdown editor
- Use the AI Structure button to organize messy notes
- Preview your content in real-time
- Publish directly to the blog system

**Visual Canvas**

- Create visual diagrams and flowcharts at `/canvas`
- Use Excalidraw for collaborative whiteboarding
- Save and organize multiple canvases

**Blog Publishing**

- Publish markdown documents as blog posts
- SEO-optimized with automatic table of contents
- Tag system for content organization

## Configuration

### Database Configuration

The application uses PostgreSQL with Prisma ORM. Key models include:

- `User` - User accounts and authentication
- `Blog` - Blog posts with markdown content
- `Canvas` - Visual canvas data
- `Todo` - Task management
- `Tag` - Content categorization

### Authentication

Better Auth handles authentication with support for:

- Email/password authentication
- Google OAuth integration
- Session management
- Protected route middleware

### AI Integration

Google Gemini AI is used for:

- Converting messy notes to structured markdown
- Content organization and formatting
- Requires valid API key in environment variables

## Development & Contribution

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `npm run postinstall` - Generate Prisma client

### Code Style

- TypeScript with strict mode enabled
- ESLint with Next.js configuration
- Tailwind CSS for styling
- Component-based architecture with shadcn/ui

### Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run linting
5. Submit a pull request

## Support & Maintenance

For support:

- Open an issue on GitHub
- Check existing documentation
- Review the codebase for implementation details

The project is maintained as an open-source creator workspace platform.
