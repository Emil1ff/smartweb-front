import { Component } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/Button";

export class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Dashboard route render failed", error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <section className="mx-auto grid min-h-96 max-w-2xl place-items-center rounded-3xl border border-red-100 bg-white p-8 text-center shadow-sm">
        <div>
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-red-50 text-red-600">
            <AlertTriangle className="size-7" />
          </span>
          <h1 className="mt-5 text-2xl font-black text-slate-950">Bölmə göstərilə bilmədi</h1>
          <p className="mt-2 text-sm text-slate-500">Məlumat formatı gözləniləndən fərqli oldu. Səhifəni yeniləyərək serverdən təkrar alın.</p>
          <Button className="mt-6" onClick={() => window.location.reload()}>Səhifəni yenilə</Button>
        </div>
      </section>
    );
  }
}
