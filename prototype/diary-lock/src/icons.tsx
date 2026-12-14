import type { JSX } from "solid-js";

type Props = { size?: number; class?: string };

function S(props: Props & { children: JSX.Element; viewBox?: string }) {
  return (
    <svg
      width={props.size ?? 18}
      height={props.size ?? 18}
      viewBox={props.viewBox ?? "0 0 24 24"}
      fill="none"
      stroke="currentColor"
      stroke-width="1.4"
      stroke-linecap="round"
      stroke-linejoin="round"
      class={props.class}
      aria-hidden="true"
    >
      {props.children}
    </svg>
  );
}

export const Lock = (p: Props) => (
  <S {...p}>
    <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    <circle cx="12" cy="15.5" r="1.1" fill="currentColor" stroke="none" />
  </S>
);

export const Unlock = (p: Props) => (
  <S {...p}>
    <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
    <path d="M8 10.5V7.5a4 4 0 0 1 7.5-1.9" />
    <circle cx="12" cy="15.5" r="1.1" fill="currentColor" stroke="none" />
  </S>
);

export const FaceId = (p: Props) => (
  <S {...p}>
    <path d="M4 9V6.5A2.5 2.5 0 0 1 6.5 4H9M15 4h2.5A2.5 2.5 0 0 1 20 6.5V9M20 15v2.5a2.5 2.5 0 0 1-2.5 2.5H15M9 20H6.5A2.5 2.5 0 0 1 4 17.5V15" />
    <path d="M9 10.5v1.2M15 10.5v1.2M12 10v3h-1.1" />
    <path d="M9.4 16.2c1.5 1.1 3.7 1.1 5.2 0" />
  </S>
);

export const Backspace = (p: Props) => (
  <S {...p}>
    <path d="M9 5h9.5A1.5 1.5 0 0 1 20 6.5v11a1.5 1.5 0 0 1-1.5 1.5H9L3 12z" />
    <path d="M12 9.5l5 5M17 9.5l-5 5" />
  </S>
);

export const Check = (p: Props) => (
  <S {...p}>
    <path d="M4.5 12.5l5 5 10-11" />
  </S>
);

export const X = (p: Props) => (
  <S {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </S>
);

export const Shield = (p: Props) => (
  <S {...p}>
    <path d="M12 3l7 3v5.5c0 4.2-2.9 7.9-7 9.5-4.1-1.6-7-5.3-7-9.5V6z" />
    <path d="M9 12l2 2 4-4.2" />
  </S>
);

export const Spark = (p: Props) => (
  <S {...p}>
    <path d="M12 3.5l1.7 5.1 5.1 1.7-5.1 1.7L12 17.1l-1.7-5.1-5.1-1.7 5.1-1.7z" />
    <path d="M18.5 16.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
  </S>
);

export const Book = (p: Props) => (
  <S {...p}>
    <path d="M5 4.5h9.5A2.5 2.5 0 0 1 17 7v13H7.5A2.5 2.5 0 0 1 5 17.5z" />
    <path d="M5 17.5A2.5 2.5 0 0 1 7.5 15H17" />
    <path d="M9 8.5h4" />
  </S>
);

export const Eye = (p: Props) => (
  <S {...p}>
    <path d="M2.8 12S6.3 6.5 12 6.5 21.2 12 21.2 12 17.7 17.5 12 17.5 2.8 12 2.8 12z" />
    <circle cx="12" cy="12" r="2.6" />
  </S>
);

export const EyeOff = (p: Props) => (
  <S {...p}>
    <path d="M4 4l16 16" />
    <path d="M9.6 5.2A9.6 9.6 0 0 1 12 5c5.7 0 9.2 7 9.2 7a17 17 0 0 1-2.9 3.7M6.4 7.2A17.5 17.5 0 0 0 2.8 12S6.3 19 12 19a9.4 9.4 0 0 0 3.1-.5" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  </S>
);

export const Clock = (p: Props) => (
  <S {...p}>
    <circle cx="12" cy="12" r="8.2" />
    <path d="M12 7.5V12l3 1.8" />
  </S>
);

export const ChevronRight = (p: Props) => (
  <S {...p}>
    <path d="M9 5l7 7-7 7" />
  </S>
);

export const ChevronLeft = (p: Props) => (
  <S {...p}>
    <path d="M15 5l-7 7 7 7" />
  </S>
);

export const Plus = (p: Props) => (
  <S {...p}>
    <path d="M12 5v14M5 12h14" />
  </S>
);

export const Grip = (p: Props) => (
  <S {...p}>
    <circle cx="9" cy="7" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="15" cy="7" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="9" cy="12" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="15" cy="12" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="9" cy="17" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="15" cy="17" r="1.1" fill="currentColor" stroke="none" />
  </S>
);

export const Search = (p: Props) => (
  <S {...p}>
    <circle cx="10.8" cy="10.8" r="6.3" />
    <path d="M15.5 15.5L20 20" />
  </S>
);

export const ArrowUp = (p: Props) => (
  <S {...p}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </S>
);

export const ArrowDown = (p: Props) => (
  <S {...p}>
    <path d="M12 5v14M6 13l6 6 6-6" />
  </S>
);

export const ArrowRight = (p: Props) => (
  <S {...p}>
    <path d="M4 12h15M13 6l6 6-6 6" />
  </S>
);

export const Trash = (p: Props) => (
  <S {...p}>
    <path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l1 13h9l1-13" />
  </S>
);

export const Warning = (p: Props) => (
  <S {...p}>
    <path d="M12 4.5L21 20H3z" />
    <path d="M12 10v4.2" />
    <circle cx="12" cy="17" r="0.9" fill="currentColor" stroke="none" />
  </S>
);

export const Mail = (p: Props) => (
  <S {...p}>
    <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
    <path d="M4 7l8 6 8-6" />
  </S>
);

export const More = (p: Props) => (
  <S {...p}>
    <circle cx="6" cy="12" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="18" cy="12" r="1.1" fill="currentColor" stroke="none" />
  </S>
);

export const Layers = (p: Props) => (
  <S {...p}>
    <path d="M12 3.5l8.5 4.6L12 12.7 3.5 8.1z" />
    <path d="M3.5 12.4L12 17l8.5-4.6M3.5 16.6L12 21.2l8.5-4.6" />
  </S>
);
