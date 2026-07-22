export default function EnHome() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background text-foreground">
      <h1 className="text-3xl font-bold">English Home (en)</h1>
      <p className="text-muted-foreground">
        This page is served under the <code>/en</code> locale prefix.
      </p>
    </div>
  );
}
