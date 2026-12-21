interface LogoProps {
  className?: string;
}

export function YouTubeLogo({ className = 'w-6 h-6' }: LogoProps) {
  return (
    <svg
      viewBox="0 0 28 20"
      className={className}
      role="img"
      aria-label="YouTube logo"
      fill="none"
    >
      <path
        d="M27.42 3.12a3.51 3.51 0 0 0-2.47-2.48C22.77 0 14 0 14 0S5.23 0 3.05.64A3.51 3.51 0 0 0 .58 3.12C0 5.31 0 10 0 10s0 4.69.58 6.88a3.51 3.51 0 0 0 2.47 2.48C5.23 20 14 20 14 20s8.77 0 10.95-.64a3.51 3.51 0 0 0 2.47-2.48C28 14.69 28 10 28 10s0-4.69-.58-6.88Z"
        fill="#FF0033"
      />
      <path d="M11.2 14.29 18.47 10 11.2 5.71v8.58Z" fill="#FFFFFF" />
    </svg>
  );
}

export function FacebookLogo({ className = 'w-6 h-6' }: LogoProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      role="img"
      aria-label="Facebook logo"
      fill="none"
    >
      <circle cx="12" cy="12" r="11.5" fill="#1877F2" />
      <path
        d="M15.72 15.17 16.25 11.8h-3.23V9.61c0-.92.45-1.82 1.9-1.82H16.4V4.92s-1.34-.23-2.62-.23c-2.67 0-4.42 1.62-4.42 4.55V11.8H6.38v3.37h2.98v8.15a12.1 12.1 0 0 0 3.66 0v-8.15h2.7Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function TikTokLogo({ className = 'w-6 h-6' }: LogoProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      role="img"
      aria-label="TikTok logo"
      fill="none"
    >
      <rect width="24" height="24" rx="6" fill="#0B0D14" />
      <path
        d="M16.15 7.42a3.7 3.7 0 0 1-2.18-2.96V4h-2.55v10.22a2.14 2.14 0 1 1-1.48-2.03V9.56a4.7 4.7 0 1 0 4.03 4.66V8.99a6.24 6.24 0 0 0 3.64 1.17V7.63a3.66 3.66 0 0 1-1.46-.21Z"
        transform="translate(-0.75 -0.45)"
        fill="#25F4EE"
      />
      <path
        d="M16.15 7.42a3.7 3.7 0 0 1-2.18-2.96V4h-2.55v10.22a2.14 2.14 0 1 1-1.48-2.03V9.56a4.7 4.7 0 1 0 4.03 4.66V8.99a6.24 6.24 0 0 0 3.64 1.17V7.63a3.66 3.66 0 0 1-1.46-.21Z"
        transform="translate(0.75 0.45)"
        fill="#FE2C55"
      />
      <path
        d="M16.15 7.42a3.7 3.7 0 0 1-2.18-2.96V4h-2.55v10.22a2.14 2.14 0 1 1-1.48-2.03V9.56a4.7 4.7 0 1 0 4.03 4.66V8.99a6.24 6.24 0 0 0 3.64 1.17V7.63a3.66 3.66 0 0 1-1.46-.21Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function TelegramLogo({ className = 'w-4 h-4' }: LogoProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
      <path d="M21.94 4.35a1.2 1.2 0 0 0-1.6-.96L2.5 10.22a1.15 1.15 0 0 0 .06 2.17l4.53 1.48 1.72 5.45a1.1 1.1 0 0 0 1.84.42l2.63-2.57 4.86 3.55a1.2 1.2 0 0 0 1.88-.72l2.92-15.65ZM8.62 13.06l8.93-5.6-6.98 6.95-.34 3.45-1.61-4.8Z" />
    </svg>
  );
}
