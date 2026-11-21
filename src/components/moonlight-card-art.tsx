/** Original Moonlight artwork, with isolated decorative layers for the short entry cue. */
export function MoonlightCardArt({ className }: { className?: string }) {
  return <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 560" width={640} height={560} fill="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="home-moonlight-water" x1="320" y1="232" x2="320" y2="520" gradientUnits="userSpaceOnUse"><stop stopColor="#253F70" /><stop offset="1" stopColor="#10243B" stopOpacity="0" /></linearGradient>
      <linearGradient id="home-moonlight-sand" x1="530" y1="410" x2="372" y2="558" gradientUnits="userSpaceOnUse"><stop stopColor="#DBD4BE" /><stop offset="1" stopColor="#B8BAAE" /></linearGradient>
      <radialGradient id="home-moonlight-halo"><stop stopColor="#A8BEF5" stopOpacity=".15" /><stop offset="1" stopColor="#A8BEF5" stopOpacity="0" /></radialGradient>
      <linearGradient id="home-moonlight-reflection" x1="352" y1="244" x2="352" y2="445" gradientUnits="userSpaceOnUse"><stop stopColor="#E9E7D5" stopOpacity=".5" /><stop offset="1" stopColor="#A4B7DE" stopOpacity="0" /></linearGradient>
      <mask id="home-moonlight-crescent" maskUnits="userSpaceOnUse" x="280" y="78" width="154" height="154"><rect x="280" y="78" width="154" height="154" fill="white" /><circle cx="327" cy="123" r="68" fill="black" /></mask>
    </defs>
    <ellipse cx="355" cy="204" rx="204" ry="204" fill="url(#home-moonlight-halo)" />
    <path d="M127 251C219 240 445 240 557 251L612 511H56L127 251Z" fill="url(#home-moonlight-water)" />
    <g data-moonlight-motion-part="moon"><circle cx="357" cy="154" r="72" fill="#F5EFDA" mask="url(#home-moonlight-crescent)" /></g>
    <path d="m464 204 3 8 8 3-8 3-3 8-3-8-8-3 8-3 3-8Z" fill="#E6E6DC" />
    <path d="m212 131 3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z" fill="#95B2F0" />
    <g fill="#BBCBE6"><circle cx="278" cy="91" r="1.6" /><circle cx="476" cy="105" r="1.8" /><circle cx="503" cy="163" r="1.5" /><circle cx="160" cy="209" r="2" /><circle cx="239" cy="223" r="1.3" /><circle cx="391" cy="67" r="1.2" /><circle cx="533" cy="227" r="1.3" /></g>
    <g data-moonlight-motion-part="reflection"><path d="M332 256h34m-42 16h52m-63 19h75m-88 23h105m-122 27h140m-158 33h178m-198 40h216" stroke="url(#home-moonlight-reflection)" strokeWidth="3" strokeLinecap="round" /></g>
    <path d="M123 280c47-8 95-8 143-3m175-2c39-3 78-1 117 5M73 349c61-9 120-8 179-2m181 4c48-5 97-3 143 3M89 423c56-7 111-5 162 0" stroke="#5976A3" strokeOpacity=".38" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M596 359C513 364 513 410 462 433C412 455 337 438 284 475C250 499 241 529 219 554H629L596 359Z" fill="url(#home-moonlight-sand)" />
    <path d="M591 351C508 359 507 404 456 424C401 447 329 429 277 467C245 489 233 524 211 547" stroke="#F6F2E2" strokeOpacity=".65" strokeWidth="3" strokeLinecap="round" />
    <path d="M581 337C500 346 499 387 450 409C393 434 326 415 269 453" stroke="#7994B9" strokeOpacity=".45" strokeWidth="1.5" strokeLinecap="round" />
    <g data-moonlight-motion-part="boat"><g transform="translate(201 354) rotate(-9)"><path d="m-37 0 15 20h43L39 0H-37Z" fill="#E8E9E5" /><path d="M1-32 28-2H1v-30Z" fill="#F8F7F3" /><path d="m-28-2 29-30v30h-29Z" fill="#A9C1EC" /><path d="M-35 1 2 11 37 1" stroke="#B7C8E2" strokeWidth="1.5" /></g></g>
    <path d="M177 388c21 4 44 4 66 0" stroke="#A8BDDF" strokeOpacity=".35" strokeWidth="2" strokeLinecap="round" />
    <g fill="#7A8B96" fillOpacity=".45"><ellipse cx="447" cy="476" rx="3" ry="1.7" transform="rotate(-22 447 476)" /><ellipse cx="460" cy="487" rx="3" ry="1.7" transform="rotate(-22 460 487)" /><ellipse cx="477" cy="492" rx="3" ry="1.7" transform="rotate(-16 477 492)" /><ellipse cx="488" cy="504" rx="3" ry="1.7" transform="rotate(-16 488 504)" /></g>
  </svg>;
}
