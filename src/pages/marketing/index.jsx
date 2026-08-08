import {
  ArrowRight,
  BarChart3,
  Bot,
  Check,
  ChevronDown,
  Clock3,
  Code2,
  Database,
  GitBranch,
  Globe2,
  LayoutDashboard,
  Layers3,
  Menu,
  PlugZap,
  Quote,
  ShieldCheck,
  Sparkles,
  Users,
  WalletCards,
  Workflow,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { platformMarketingApi } from "@/services/api";
import { fallbackMarketingContent } from "./fallbackContent";
import "./marketing.css";

const featureIcons = {
  layout: LayoutDashboard,
  workflow: Workflow,
  chart: BarChart3,
  bot: Bot,
  users: Users,
  code: Code2,
  clock: Clock3,
  wallet: WalletCards,
  unplug: PlugZap,
};

export default function MarketingPage() {
  const [content, setContent] = useState(fallbackMarketingContent);
  const [language, setLanguage] = useState(() =>
    ["az", "en", "ru"].includes(localStorage.getItem("smartweb-language"))
      ? localStorage.getItem("smartweb-language")
      : "az",
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [yearly, setYearly] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    platformMarketingApi
      .publicPage(language, controller.signal)
      .then((response) => {
        if (response?.data?.content) setContent(response.data.content);
      })
      .catch(() => setContent(fallbackMarketingContent));
    localStorage.setItem("smartweb-language", language);
    return () => controller.abort();
  }, [language]);

  useEffect(() => {
    document.title = content.meta?.title ?? "SmartWeb";
    const description = document.querySelector('meta[name="description"]');
    if (description) description.content = content.meta?.description ?? "";
  }, [content]);

  const charts = useMemo(() => [38, 55, 43, 72, 61, 84, 76, 92, 68, 88, 95, 82], []);

  return (
    <div className="marketing-page">
      <div className="marketing-aurora marketing-aurora--one" />
      <div className="marketing-aurora marketing-aurora--two" />
      <header className="marketing-nav-wrap">
        <nav className="marketing-nav" aria-label="Əsas naviqasiya">
          <a className="marketing-brand" href="#hero" aria-label="SmartWeb ana səhifə">
            <BrandMark />
            <span><b>{content.brand?.name}</b><small>{content.brand?.tagline}</small></span>
          </a>
          <div className={`marketing-links ${menuOpen ? "is-open" : ""}`}>
            {(content.navigation ?? []).map((item) => (
              <a href={item.href} key={item.href} onClick={() => setMenuOpen(false)}>{item.label}</a>
            ))}
          </div>
          <div className="marketing-actions">
            <select aria-label="Dil" value={language} onChange={(event) => setLanguage(event.target.value)}>
              <option value="az">AZ</option><option value="en">EN</option><option value="ru">RU</option>
            </select>
            <Link className="marketing-login" to="/auth/sign-in">{content.auth?.loginLabel}</Link>
            <Link className="marketing-btn marketing-btn--small" to="/auth/register">{content.auth?.registerLabel}<ArrowRight /></Link>
            <button className="marketing-menu" type="button" aria-label="Menyunu aç" onClick={() => setMenuOpen((value) => !value)}>{menuOpen ? <X /> : <Menu />}</button>
          </div>
        </nav>
      </header>

      <main>
        <section className="marketing-hero marketing-container" id="hero">
          <a className="marketing-pill" href="#features"><Sparkles /> {content.announcement} <ArrowRight /></a>
          <h1>{content.hero?.title}<span>{content.hero?.accent}</span></h1>
          <p className="marketing-lead">{content.hero?.description}</p>
          <div className="marketing-hero-actions">
            <Link className="marketing-btn" to="/auth/register">{content.hero?.primaryLabel}<ArrowRight /></Link>
            <a className="marketing-btn marketing-btn--ghost" href="#workflow">{content.hero?.secondaryLabel}</a>
          </div>
          <div className="marketing-dashboard-shell">
            <div className="marketing-window-bar"><i /><i /><i /><span>{content.dashboard?.subtitle}</span></div>
            <div className="marketing-dashboard">
              <aside className="marketing-demo-side">
                <div className="marketing-demo-brand"><BrandMark compact /><b>{content.dashboard?.title}</b></div>
                {(content.dashboard?.menu ?? []).map((label, index) => <div className={`marketing-demo-link ${index === 0 ? "active" : ""}`} key={label}><span>{index === 0 ? <LayoutDashboard /> : index === 1 ? <Database /> : <Globe2 />}</span>{label}</div>)}
                <div className="marketing-demo-user"><span>EH</span><div><b>Emil Həsənov</b><small>Workspace owner</small></div></div>
              </aside>
              <div className="marketing-demo-main">
                <div className="marketing-demo-head"><div><small>İCMAL</small><h3>Layihənizin nəbzi</h3></div><button>Canlı <span /></button></div>
                <div className="marketing-demo-metrics">{(content.dashboard?.metrics ?? []).map((metric) => <article key={metric.label}><span>{metric.label}</span><b>{metric.value}</b><small>{metric.delta}</small></article>)}</div>
                <div className="marketing-demo-grid">
                  <article className="marketing-chart"><div className="marketing-card-head"><b>{content.dashboard?.activityTitle}</b><span>7 gün</span></div><div className="marketing-bars">{charts.map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</div></article>
                  <article className="marketing-assistant"><div className="marketing-card-head"><b><Bot /> {content.dashboard?.assistantTitle}</b><span className="online-dot" /></div><p>{content.dashboard?.assistantPrompt}</p><div>{content.dashboard?.assistantAnswer}</div><button>Studioya keç <ArrowRight /></button></article>
                </div>
              </div>
            </div>
          </div>
          <p className="marketing-trust-label">{content.hero?.trustLabel}</p>
          <div className="marketing-trust">{(content.hero?.trustItems ?? []).map((item) => <span key={item}>{item}</span>)}</div>
        </section>

        <section className="marketing-proof" id="proof">
          <div className="marketing-container marketing-proof-grid">{(content.proof?.metrics ?? []).map((metric) => <div key={metric.label}><b>{metric.value}</b><span>{metric.label}</span></div>)}</div>
        </section>

        <section className="marketing-section marketing-container">
          <SectionHeading data={content.proof} />
          <div className="marketing-problem-grid">{(content.proof?.items ?? []).map((item) => <FeatureCard item={item} key={item.title} />)}</div>
        </section>

        <section className="marketing-section marketing-section--muted" id="features">
          <div className="marketing-container"><SectionHeading data={content.features} center />
            <div className="marketing-feature-grid">{(content.features?.items ?? []).map((item, index) => <FeatureCard item={item} key={item.title} featured={index === 0} />)}</div>
          </div>
        </section>

        <section className="marketing-section marketing-container" id="workflow">
          <SectionHeading data={content.steps} center />
          <div className="marketing-steps">{(content.steps?.items ?? []).map((item, index) => <article key={item.title}><span>0{index + 1}</span><div><b>{item.title}</b><p>{item.description}</p></div>{index < content.steps.items.length - 1 && <ArrowRight />}</article>)}</div>
        </section>

        <section className="marketing-section marketing-integrations" id="integrations">
          <div className="marketing-container marketing-integrations-grid"><SectionHeading data={content.integrations} /><div className="marketing-logo-cloud">{(content.integrations?.items ?? []).map((item, index) => <div key={item}><span>{index % 3 === 0 ? <Sparkles /> : index % 3 === 1 ? <Globe2 /> : <Zap />}</span>{item}</div>)}</div></div>
        </section>

        <section className="marketing-section marketing-container" id="pricing">
          <SectionHeading data={content.pricing} center />
          <div className="marketing-billing-toggle"><button className={!yearly ? "active" : ""} onClick={() => setYearly(false)}>{content.pricing?.monthlyLabel}</button><button className={yearly ? "active" : ""} onClick={() => setYearly(true)}>{content.pricing?.yearlyLabel}<span>-17%</span></button></div>
          <div className="marketing-pricing-grid">{(content.pricing?.plans ?? []).map((plan) => <article className={plan.featured ? "featured" : ""} key={plan.name}>{plan.featured && <span className="marketing-popular">Ən çox seçilən</span>}<h3>{plan.name}</h3><p>{plan.description}</p><strong>{yearly ? plan.yearly : plan.monthly}<small>{plan.monthly.startsWith("₼") && plan.monthly !== "₼0" ? yearly ? "/ il" : "/ ay" : ""}</small></strong><Link className={`marketing-btn ${plan.featured ? "" : "marketing-btn--ghost"}`} to="/auth/register">{plan.cta}</Link><ul>{plan.features.map((feature) => <li key={feature}><Check />{feature}</li>)}</ul></article>)}</div>
        </section>

        <section className="marketing-section marketing-section--muted"><div className="marketing-container"><SectionHeading data={content.testimonials} center /><div className="marketing-testimonials">{(content.testimonials?.items ?? []).map((item) => <article key={item.name}><Quote /><p>{item.quote}</p><div><span>{item.name.split(" ").map((part) => part[0]).join("").slice(0, 2)}</span><div><b>{item.name}</b><small>{item.role}</small></div></div></article>)}</div></div></section>

        <section className="marketing-section marketing-container" id="faq"><SectionHeading data={content.faq} center /><div className="marketing-faq">{(content.faq?.items ?? []).map((item, index) => <article className={openFaq === index ? "open" : ""} key={item.question}><button onClick={() => setOpenFaq(openFaq === index ? -1 : index)}><b>{item.question}</b><ChevronDown /></button><div><p>{item.answer}</p></div></article>)}</div></section>

        <section className="marketing-cta marketing-container"><div><span><Sparkles /></span><h2>{content.cta?.title}</h2><p>{content.cta?.description}</p><div><Link className="marketing-btn" to="/auth/register">{content.cta?.primaryLabel}<ArrowRight /></Link><Link className="marketing-btn marketing-btn--light" to="/auth/sign-in">{content.cta?.secondaryLabel}</Link></div></div></section>
      </main>

      <footer className="marketing-footer"><div className="marketing-container marketing-footer-grid"><div><a className="marketing-brand" href="#hero"><BrandMark /><span><b>{content.brand?.name}</b><small>{content.brand?.tagline}</small></span></a><p>{content.footer?.description}</p><div className="marketing-social"><a href="https://github.com" aria-label="GitHub"><GitBranch /></a><a href="#hero" aria-label="SmartWeb"><Globe2 /></a></div></div>{(content.footer?.columns ?? []).map((column) => <div key={column.title}><b>{column.title}</b>{column.links.map((link) => <a href="#hero" key={link}>{link}</a>)}</div>)}<div><b>Yeniliklər</b><p>Məhsul yeniliklərini ilk siz alın.</p><form onSubmit={(event) => event.preventDefault()}><input aria-label="E-poçt" placeholder={content.footer?.newsletterPlaceholder} type="email"/><button>{content.footer?.newsletterLabel}</button></form></div></div><div className="marketing-container marketing-copyright">{content.footer?.copyright}<span><ShieldCheck /> Təhlükəsiz və etibarlı platforma</span></div></footer>
    </div>
  );
}

function BrandMark({ compact = false }) {
  return <span className={`marketing-brand-mark ${compact ? "compact" : ""}`}><Layers3 aria-hidden="true" /></span>;
}

function SectionHeading({ data, center = false }) {
  return <div className={`marketing-heading ${center ? "center" : ""}`}><span>{data?.eyebrow}</span><h2>{data?.title}</h2>{data?.description && <p>{data.description}</p>}</div>;
}

function FeatureCard({ item, featured = false }) {
  const Icon = featureIcons[item.icon] ?? Sparkles;
  return <article className={`marketing-feature-card ${featured ? "featured" : ""}`}><span className="marketing-feature-icon"><Icon /></span>{item.badge && <small>{item.badge}</small>}<h3>{item.title}</h3><p>{item.description}</p><a href="#workflow">Ətraflı <ArrowRight /></a></article>;
}
