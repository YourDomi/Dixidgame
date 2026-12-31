import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page narrow">
      <h1>Nothing here</h1>
      <p>This page does not exist.</p>
      <Link className="button" href="/">Go to the start</Link>
    </main>
  );
}
