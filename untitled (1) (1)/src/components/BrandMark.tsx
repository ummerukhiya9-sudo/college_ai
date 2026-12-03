export function BrandMark({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="28" height="28" rx="6" fill={light ? '#2467C8' : '#142B4A'} />
        <path
          d="M14 6.5L6.5 10.25L14 14L21.5 10.25L14 6.5Z"
          fill="#FFFFFF"
        />
        <path
          d="M8.5 12.75V17.4C8.5 18.7 10.95 20.25 14 20.25C17.05 20.25 19.5 18.7 19.5 17.4V12.75L14 15.5L8.5 12.75Z"
          fill="#55B8AE"
        />
      </svg>
      <span
        className={`font-display text-[17px] font-bold tracking-tight ${
          light ? 'text-white' : 'text-[#142B4A]'
        }`}
      >
        CampusConnect AI
      </span>
    </span>
  );
}
