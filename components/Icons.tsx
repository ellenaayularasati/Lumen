import type { SVGProps } from "react";

function Base({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export const MicIcon = (p: SVGProps<SVGSVGElement>) => (
  <Base {...p}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </Base>
);
export const StopIcon = (p: SVGProps<SVGSVGElement>) => (
  <Base {...p}>
    <rect x="7" y="7" width="10" height="10" rx="2.5" fill="currentColor" stroke="none" />
  </Base>
);
export const ArrowUpIcon = (p: SVGProps<SVGSVGElement>) => (
  <Base {...p}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </Base>
);
export const VolumeIcon = (p: SVGProps<SVGSVGElement>) => (
  <Base {...p}>
    <path d="M4 10v4h3l5 4V6L7 10H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" />
  </Base>
);
export const VolumeOffIcon = (p: SVGProps<SVGSVGElement>) => (
  <Base {...p}>
    <path d="M4 10v4h3l5 4V6L7 10H4zM16 9.5l5 5M21 9.5l-5 5" />
  </Base>
);
export const CloseIcon = (p: SVGProps<SVGSVGElement>) => (
  <Base {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Base>
);
export const ListIcon = (p: SVGProps<SVGSVGElement>) => (
  <Base {...p}>
    <path d="M5 7h14M5 12h14M5 17h9" />
  </Base>
);
export const ChevronIcon = (p: SVGProps<SVGSVGElement>) => (
  <Base {...p}>
    <path d="M9 6l6 6-6 6" />
  </Base>
);
export const PlusIcon = (p: SVGProps<SVGSVGElement>) => (
  <Base {...p}>
    <path d="M12 5v14M5 12h14" />
  </Base>
);
export const RestartIcon = (p: SVGProps<SVGSVGElement>) => (
  <Base {...p}>
    <path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5" />
  </Base>
);
export const SparkIcon = (p: SVGProps<SVGSVGElement>) => (
  <Base {...p} strokeWidth="1.4">
    <path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19" />
  </Base>
);

/** LinkedIn's "in" mark in its brand blue. Used only beside links that open LinkedIn. */
export const LinkedInIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" {...p}>
    <rect width="24" height="24" rx="4" fill="#0A66C2" />
    <path
      fill="#fff"
      d="M7.1 9.3H4.3v9.2h2.8V9.3ZM5.7 5.2a1.65 1.65 0 1 0 0 3.3 1.65 1.65 0 0 0 0-3.3ZM19.7 18.5v-5.1c0-2.7-1.4-4.3-3.6-4.3-1.3 0-2.1.6-2.6 1.3V9.3h-2.8v9.2h2.8v-4.9c0-1.3.6-2.1 1.7-2.1 1 0 1.6.7 1.6 2.1v4.9h2.9Z"
    />
  </svg>
);
