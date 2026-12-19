/** Two stacked copies of a label; the second rolls in on hover/focus of the nearest `.roll-host`. */
export default function RollText({ children, className = '' }) {
  return (
    <span className={`roll ${className}`}>
      <span>{children}</span>
      <span aria-hidden="true">{children}</span>
    </span>
  );
}
