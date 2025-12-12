# Steam Trap Selection Tool - Next.js Version

This is a modern web application for selecting steam traps, migrated from Gradio to Next.js with React and TypeScript.

## Overview

The Steam Trap Selection Tool (Snap-5) is a quick steam trap selection tool designed to help users find suitable steam traps based on various criteria including:
- Operating pressure and capacity requirements
- Connection size, material, and type preferences
- Trap type specifications
- Additional filters for specific requirements

**Important Note:** This tool is intended to assist with querying equipment data. It is the responsibility of the user to validate all performance criteria before installation.

## Features

- **Modern UI**: Built with Next.js, React, and Tailwind CSS for a responsive, fast user interface
- **Real-time Filtering**: Results update automatically as you change input parameters
- **Comprehensive Filtering**: Filter by pressure, capacity, size, material, connection type, trap type, and more
- **Technical Information**: Direct links to TI sheets for each steam trap
- **Type-Safe**: Written in TypeScript for better code quality and developer experience

## Tech Stack

- **Framework**: Next.js 15 (App Router)
- **Frontend**: React 18 with TypeScript
- **Styling**: Tailwind CSS
- **Data Processing**: CSV parsing with csv-parse, Excel reading with xlsx
- **API**: Next.js API Routes for server-side data processing

## Getting Started

### Prerequisites

- Node.js 18 or higher
- npm or yarn package manager

### Installation

1. Navigate to the project directory:
```bash
cd TrapSizer-2.0
```

2. Install dependencies:
```bash
npm install
```

### Running the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to see the application.

### Building for Production

```bash
npm run build
npm start
```

## Project Structure

```
TrapSizer-2.0/
├── app/                      # Next.js app directory
│   ├── api/                 # API routes
│   │   └── steam-traps/    # Steam trap selection endpoint
│   ├── globals.css         # Global styles
│   ├── layout.tsx          # Root layout component
│   └── page.tsx            # Home page
├── components/              # React components
│   ├── Header.tsx          # Navigation header
│   ├── InputPanel.tsx      # User input form
│   └── ResultsTable.tsx    # Results display table
├── lib/                     # Utility functions
│   └── unitConversions.ts  # Unit conversion helpers
├── MD Files/                # Additional documentation
│   ├── CAPACITY_CALCULATION.md
│   └── TROUBLESHOOTING.md
├── public/                  # Static assets
│   ├── SNAP5-binary-v1.8.csv        # Binary trap data
│   ├── snaptool-v1.8.xlsx           # Capacity data
│   ├── manifest.json                # PWA manifest
│   └── *.pdf                        # Documentation PDFs
├── .gitignore              # Git ignore rules
├── package.json            # Dependencies
├── tsconfig.json          # TypeScript configuration
├── tailwind.config.ts     # Tailwind CSS configuration
├── postcss.config.mjs     # PostCSS configuration
└── next.config.js         # Next.js configuration
```

## Data Files

The application uses two main data files:
- **SNAP5-binary-v1.8.csv**: Contains trap specifications, materials, sizes, and binary attributes
- **snaptool-v1.8.xlsx**: Contains capacity data for interpolation calculations

### Security Note on xlsx Package

The `xlsx` package currently has known vulnerabilities (Prototype Pollution and ReDoS) with no fix available. However, **this poses minimal risk** for this application because:

1. **Controlled Environment**: The xlsx file is stored locally in `/public` and is not user-uploaded
2. **Trusted Data Source**: The Excel file comes from your internal data, not external users
3. **Server-Side Only**: The xlsx parsing happens server-side in the API route, not client-side
4. **No User Input**: Users cannot upload or modify Excel files through the application

**Mitigation Options:**
- **Current (Recommended)**: Continue using xlsx with awareness of the limitation since the data source is trusted
- **Alternative 1**: Convert the Excel file to CSV format and remove the xlsx dependency entirely
- **Alternative 2**: Use a different Excel parsing library like `exceljs` (though it's larger and more complex)

For production use with trusted internal data, the current setup is acceptable. Monitor the package for updates.

## Migration from Gradio

This application was migrated from a Gradio-based interface to a modern Next.js application. Key improvements include:

### Benefits of Next.js over Gradio:
1. **Better Performance**: Client-side rendering with server-side data processing
2. **More Control**: Complete control over UI/UX and styling
3. **Better Developer Experience**: TypeScript, hot reloading, modern tooling
4. **Production Ready**: Built-in optimization, SEO, and deployment features
5. **Scalability**: Can easily add new features, API integrations, and pages
6. **Customizable**: Full control over every aspect of the interface
7. **Better Mobile Support**: Responsive design works on all devices

### Differences from Original:
- Modern, customizable UI with Tailwind CSS
- Type-safe TypeScript throughout
- Real-time reactive updates
- Component-based architecture for easier maintenance
- Better error handling and loading states

## API Endpoints

### POST /api/steam-traps

Filters and returns suitable steam traps based on user criteria.

**Request Body:**
```json
{
  "pressure": 30,
  "capacity": 30,
  "maxPressure": 25,
  "types": ["Float & Thermostatic"],
  "sizes": ["0.5\"", "0.75\""],
  "materials": ["Stainless Steel"],
  "connectionTypes": ["THD"],
  "filters": ["Universal Trap"]
}
```

**Response:**
```json
{
  "results": [
    {
      "Steam Trap": "UTD52L + Connector",
      "Estimated Capacity (lbs/hr @ DP)": "150.00",
      "Available Sizes": "0.5\", 0.75\", 1\"",
      "Available Materials": "Carbon Steel, Stainless Steel",
      "Available Connection Types": "THD, SW, ANSI 150, ANSI 300, ANSI 600",
      "Type": "Thermodynamic",
      "TI Sheet": "https://...",
      "Max Differential Operating Pressure (psig)": 450
    }
  ]
}
```

## Deployment

### Vercel (Recommended)

1. Push your code to GitHub
2. Import your repository on [Vercel](https://vercel.com)
3. Vercel will automatically detect Next.js and configure the build settings
4. Deploy!

### Other Platforms

The application can be deployed to any platform that supports Next.js:
- Netlify
- AWS Amplify
- Google Cloud Run
- Docker containers
- Traditional Node.js hosting

## Environment Variables

Create a `.env.local` file for local development:

```
GOOGLE_ANALYTICS_ID=G-ETSGE075RW
```

## Contributing

When making changes:
1. Follow the existing code style
2. Test thoroughly before committing
3. Update documentation as needed

## License

This tool is proprietary to Spirax Sarco.

## Support

For support or questions, refer to the support documentation in `/public/support.pdf` or contact your local Spirax Sarco representative.
