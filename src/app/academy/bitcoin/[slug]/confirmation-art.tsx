import styles from './page.module.css';

// The gold slip denotes the same transaction in all three frames.
function Block({ x, containsTransaction = false }: { x: number; containsTransaction?: boolean }) {
  return <g transform={`translate(${x} 10)`} strokeLinejoin="round" strokeWidth="1.2">
    <path d="M0 10 18 0 36 10 18 20Z" fill="#fff6d8" stroke="#be902c" />
    <path d="M0 10 18 20V40L0 30Z" fill="#fae19a" stroke="#be902c" />
    <path d="M18 20 36 10V30L18 40Z" fill="#d09d3d" stroke="#a9781f" />
    {containsTransaction && <g transform="matrix(.5 .28 0 .55 3 15)">
      <Receipt />
    </g>}
  </g>;
}

function Receipt() {
  return <g stroke="#895710" strokeWidth="1.5" strokeLinejoin="round">
    <path d="M0 0H17L24 7V26H0Z" fill="#ffc52d" />
    <path d="M17 0V7H24M5 12H19M5 18H14" fill="none" />
  </g>;
}

export function ConfirmationArt({ index }: { index: number }) {
  return <svg viewBox="0 0 104 58" width="104" height="58" className={styles.art} aria-hidden="true" focusable="false">
    {index === 0 ? <>
      <path d="M39 25 14 14M39 31 14 45M65 25 89 14M65 31 89 45" stroke="currentColor" strokeDasharray="3 3" strokeWidth="1.5" />
      {[[14,14],[14,45],[89,14],[89,45]].map(([x,y]) => <circle key={x+'-'+y} cx={x} cy={y} r="3.5" fill="currentColor" />)}
      <g transform="translate(40 16)"><Receipt /></g>
    </> : index === 1 ? <Block x={34} containsTransaction /> : <>
      <path d="M35 30H69" stroke="currentColor" strokeWidth="2" />
      <Block x={5} containsTransaction />
      <Block x={63} />
    </>}
  </svg>;
}
