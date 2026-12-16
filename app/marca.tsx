import Link from "next/link";

export function Marca() {
  return (
    <Link href="/" className="brand" aria-label="JATRAMI 2027, inicio">
      <svg width="56" height="40" viewBox="0 0 64 44" fill="currentColor" aria-hidden="true">
        <path d="M0 39 18 12l5 7-4 6-1-2L8 39zM13 39 35 5l22 34h-9L35 18 21 39z" />
        <path d="m26 39 9-14 9 14zM45 14l3-5 16 25v5h-2z" />
      </svg>
      <span>JATRAMI <b>2027</b></span>
    </Link>
  );
}
