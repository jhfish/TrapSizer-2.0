import Link from "next/link";

interface HeaderProps {
  onReset?: () => void;
}

export default function Header({ onReset }: HeaderProps) {
  return (
    <header className="bg-spirax-blue text-white py-3 px-4">
      <div className="flex flex-col items-center">
        <div className="w-full flex justify-between items-center mb-2">
          <div className="flex-1"></div>
          <h1 className="text-4xl font-bold text-center flex-1">
            Steam Trap Selection Tool
          </h1>
          <div className="flex-1 flex justify-end items-center gap-3">
          </div>
        </div>
        <nav className="flex items-center gap-5 text-lg">
          <button 
            onClick={onReset}
            className="hover:underline cursor-pointer"
          >
            Reset
          </button>
          <span>|</span>
          <a
            href="/Steam_Trap_Selection_Guide.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
          >
            Trap Application Guidance
          </a>
          <span>|</span>
          <a
            href="/Universal_Pipeline_Connectors-P127-02-US.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
          >
            Universal Trap Connector Details
          </a>
          <span>|</span>
          <a
            href="/support.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
          >
            Support
          </a>
        </nav>
      </div>
    </header>
  );
}
