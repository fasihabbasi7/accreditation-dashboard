import Ambient from "./Ambient";
/** Dark page header with a beam of light behind it. */
export default function Plate({ title, note, action, children }: { title: React.ReactNode; note?: React.ReactNode; action?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="plate"><Ambient /><div className="page-in">
      <div className="plate-head"><div><h1 className="page">{title}</h1>{note && <p className="mt-1.5">{note}</p>}</div>{action}</div>
      {children}
    </div></div>
  );
}
