export default function LogoSymbol({ tone = 'black' }: { tone?: 'black' | 'white' }) {
  return <img className="lope-symbol" src={`/assets/lope-symbol-v4-${tone}.png`} width={455} height={285} alt="" aria-hidden="true" />;
}
