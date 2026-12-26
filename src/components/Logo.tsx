import type { SVGProps } from "react";
export function LogoSymbol(props: SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" {...props}>
      <path
        fill="#6653ed"
        fillRule="evenodd"
        d="M11 21 45 3 89 25 89 57 51 78 33 68 33 94 11 82Z M33 33 55 44 33 56Z"
      />
      <path fill="#9771ff" d="m11 21 34-18 44 22-34 19Z" />
      <path fill="#3828ac" d="M55 44V66L33 56Z" />
      <path fill="#23c7de" d="m55 44 34-19v32L51 78 33 68 67 49V38Z" />
    </svg>
  );
}
