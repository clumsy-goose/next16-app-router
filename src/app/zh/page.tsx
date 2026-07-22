export const dynamic = "force-dynamic";

export default function ZhHome() {
  const renderedAt = new Date().toISOString();
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background text-foreground">
      <h1 className="text-3xl font-bold">默认语言首页（zh）</h1>
      <p className="text-muted-foreground">
        本页由 <code>/</code> 通过 <code>NextResponse.rewrite(&quot;/zh&quot;)</code> 渲染。
      </p>
      <p className="text-muted-foreground">
        服务端动态渲染时间：<code>{renderedAt}</code>（force-dynamic，构建期不再预渲染）。
      </p>
      <p className="text-muted-foreground">
        正常情况下：地址栏应仍为 <code>/</code>，HTTP 状态为 <code>200</code>。
      </p>
      <p className="text-muted-foreground">
        若地址栏在 <code>/</code> 反复刷新或浏览器报 <code>ERR_TOO_MANY_REDIRECTS</code>，
        则说明平台把 rewrite 当成了 307 redirect。
      </p>
    </div>
  );
}
