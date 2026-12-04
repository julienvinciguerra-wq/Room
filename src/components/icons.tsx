import type { JSX, SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;

function base(props: P, children: JSX.Element) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export const IconSweep = (p: P) =>
  base(p, <path d="M4 19h16M6 19l1.4-7.2a3 3 0 0 1 2.9-2.4h3.4a3 3 0 0 1 2.9 2.4L18 19M9 9V6.5A1.5 1.5 0 0 1 10.5 5h3A1.5 1.5 0 0 1 15 6.5V9" />);

export const IconVault = (p: P) =>
  base(
    p,
    <>
      <rect x="3.5" y="4" width="17" height="16" rx="2" />
      <circle cx="12" cy="12" r="3.4" />
      <path d="M12 8.6V6.8M12 17.2v-1.8M8.6 12H6.8M17.2 12h-1.8" />
    </>,
  );

export const IconSync = (p: P) =>
  base(
    p,
    <>
      <path d="M20 11a8 8 0 0 0-13.3-5.7L4 8" />
      <path d="M4 4v4h4" />
      <path d="M4 13a8 8 0 0 0 13.3 5.7L20 16" />
      <path d="M20 20v-4h-4" />
    </>,
  );

export const IconGuide = (p: P) =>
  base(
    p,
    <>
      <path d="M5 4.5h9.5A2.5 2.5 0 0 1 17 7v13H7.5A2.5 2.5 0 0 1 5 17.5z" />
      <path d="M5 17.5A2.5 2.5 0 0 1 7.5 15H17" />
      <path d="M8.5 8h5" />
    </>,
  );

export const IconLock = (p: P) =>
  base(
    p,
    <>
      <rect x="4.5" y="10.5" width="15" height="9.5" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </>,
  );

export const IconKey = (p: P) =>
  base(
    p,
    <>
      <circle cx="8" cy="12" r="3.4" />
      <path d="M11.4 12H21M18 12v3M15 12v2.2" />
    </>,
  );

export const IconFile = (p: P) =>
  base(
    p,
    <>
      <path d="M6.5 3.5h7L18 8v12.5h-11.5z" />
      <path d="M13 3.5V8h5" />
    </>,
  );

export const IconNote = (p: P) =>
  base(
    p,
    <>
      <path d="M5 4.5h14v15H5z" />
      <path d="M8.5 9h7M8.5 12.5h7M8.5 16h4" />
    </>,
  );

export const IconCopy = (p: P) =>
  base(
    p,
    <>
      <rect x="9" y="9" width="11" height="11" rx="1.6" />
      <path d="M15 5.5H5.5A1.5 1.5 0 0 0 4 7v9.5" />
    </>,
  );

export const IconEye = (p: P) =>
  base(
    p,
    <>
      <path d="M2.8 12S6.2 6 12 6s9.2 6 9.2 6-3.4 6-9.2 6-9.2-6-9.2-6Z" />
      <circle cx="12" cy="12" r="2.6" />
    </>,
  );

export const IconEyeOff = (p: P) =>
  base(
    p,
    <>
      <path d="M4 4l16 16" />
      <path d="M9.7 6.3A9.9 9.9 0 0 1 12 6c5.8 0 9.2 6 9.2 6a17 17 0 0 1-3 3.4" />
      <path d="M6.3 8.1A17 17 0 0 0 2.8 12S6.2 18 12 18a9.7 9.7 0 0 0 4-.9" />
      <path d="M10 10.2a2.6 2.6 0 0 0 3.7 3.7" />
    </>,
  );

export const IconPlus = (p: P) => base(p, <path d="M12 5v14M5 12h14" />);
export const IconX = (p: P) => base(p, <path d="M6 6l12 12M18 6 6 18" />);
export const IconCheck = (p: P) => base(p, <path d="M4.5 12.5l5 5 10-11" />);
export const IconArrow = (p: P) => base(p, <path d="M4 12h15M13 6l6 6-6 6" />);
export const IconSearch = (p: P) =>
  base(
    p,
    <>
      <circle cx="11" cy="11" r="6.2" />
      <path d="M15.6 15.6 20 20" />
    </>,
  );
export const IconTrash = (p: P) =>
  base(
    p,
    <>
      <path d="M4.5 6.5h15M9 6.5V4.8h6v1.7M6.5 6.5 7.6 20h8.8l1.1-13.5" />
      <path d="M10.2 10.5v5.5M13.8 10.5v5.5" />
    </>,
  );
export const IconDownload = (p: P) =>
  base(
    p,
    <>
      <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5" />
      <path d="M4.5 19.5h15" />
    </>,
  );
export const IconUpload = (p: P) =>
  base(
    p,
    <>
      <path d="M12 16V5M7.5 9.5 12 5l4.5 4.5" />
      <path d="M4.5 19.5h15" />
    </>,
  );
export const IconPhone = (p: P) =>
  base(
    p,
    <>
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M10.8 18.7h2.4" />
    </>,
  );
export const IconShield = (p: P) =>
  base(
    p,
    <>
      <path d="M12 3.2 19 6v5.6c0 4.3-2.9 7.5-7 9.2-4.1-1.7-7-4.9-7-9.2V6z" />
      <path d="M8.8 12.2l2.2 2.2 4.3-4.6" />
    </>,
  );
export const IconCloud = (p: P) =>
  base(
    p,
    <path d="M7.2 18.5a4.2 4.2 0 0 1-.4-8.4 5.5 5.5 0 0 1 10.6-1.3 3.8 3.8 0 0 1 1.5 7.4" />,
  );
export const IconWarn = (p: P) =>
  base(
    p,
    <>
      <path d="M12 4.2 21 19.5H3z" />
      <path d="M12 10v4M12 16.8v.4" />
    </>,
  );
export const IconClock = (p: P) =>
  base(
    p,
    <>
      <circle cx="12" cy="12" r="8.2" />
      <path d="M12 7.5V12l3 1.8" />
    </>,
  );
