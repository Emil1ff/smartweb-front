import { Boxes, KeyRound, ShieldCheck, Users } from "lucide-react";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { fetchRoles } from "@/store/slices/iamSlice";
import { fetchUsers } from "@/store/slices/usersSlice";
import { fetchWorkspaces } from "@/store/slices/workspacesSlice";
import { hasPermission } from "@/utils/accessControl";

export default function AdminHomePage() {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const language = useSelector((state) => state.ui.language);
  const users = useSelector((state) => state.users);
  const roles = useSelector((state) => state.iam.roles);
  const workspaces = useSelector((state) => state.workspaces.items);

  useEffect(() => {
    dispatch(fetchWorkspaces(false));
    if (hasPermission(user, ["Users.View"])) dispatch(fetchUsers({}));
    if (hasPermission(user, ["Roles.View"])) dispatch(fetchRoles());
  }, [dispatch, language, user]);

  const cards = [
    {
      label: "İstifadəçilər",
      value: users.pagination?.total ?? users.items.length,
      icon: Users,
      href: "/admin/users",
      iconClass: "bg-indigo-50 text-indigo-700",
    },
    {
      label: "İş sahələri",
      value: workspaces.filter((item) => !item.deletedAt).length,
      icon: Boxes,
      href: "/admin/workspaces",
      iconClass: "bg-cyan-50 text-cyan-700",
    },
    {
      label: "Aktiv rollar",
      value: roles.filter((role) => role.isActive).length,
      icon: ShieldCheck,
      href: "/admin/access-control",
      iconClass: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "İcazə rejimi",
      value: user?.permissions?.includes("*")
        ? "ROOT *"
        : `${user?.permissions?.length ?? 0} icazə`,
      icon: KeyRound,
      href: "/admin/access-control",
      iconClass: "bg-amber-50 text-amber-700",
    },
  ];

  return (
    <div className="dashboard-page">
      <header className="mb-8">
        <div className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-indigo-700">
          Platform nəzarət mərkəzi
        </div>
        <h1 className="mt-4 text-3xl font-black text-slate-950">
          Admin icmalı
        </h1>
        <p className="mt-2 max-w-2xl text-slate-500">
          SmartWeb kök sisteminin istifadəçi, workspace və giriş idarəetməsini
          bir yerdən izləyin.
        </p>
      </header>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, href, iconClass }) => (
          <Link
            className="dashboard-metric group"
            key={label}
            to={href}
          >
            <span
              className={`grid size-11 place-items-center rounded-xl ${iconClass}`}
            >
              <Icon className="size-5" />
            </span>
            <p className="mt-5 text-sm font-medium text-slate-500">{label}</p>
            <strong className="mt-1 block text-2xl font-black text-slate-950">
              {value}
            </strong>
            <span className="dashboard-metric__line" />
          </Link>
        ))}
      </section>
      <section className="mt-6 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <article className="dashboard-surface p-6">
          <h2 className="font-bold text-slate-950">Son iş sahələri</h2>
          <div className="mt-4 divide-y divide-slate-100">
            {workspaces.slice(0, 6).map((workspace) => (
              <div className="flex items-center gap-3 py-3" key={workspace.id}>
                <span className="grid size-9 place-items-center rounded-lg bg-cyan-50 text-xs font-black text-cyan-700">
                  {workspace.name.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <strong className="block truncate text-sm text-slate-800">
                    {workspace.name}
                  </strong>
                  <small className="text-slate-400">{workspace.slug}</small>
                </div>
                <span className="ml-auto text-xs font-semibold text-slate-400">
                  {workspace.type}
                </span>
              </div>
            ))}
            {workspaces.length === 0 && (
              <p className="py-6 text-sm text-slate-400">
                İş sahəsi tapılmadı.
              </p>
            )}
          </div>
        </article>
        <article className="rounded-2xl bg-slate-950 p-6 text-white">
          <ShieldCheck className="size-8 text-indigo-400" />
          <h2 className="mt-5 text-xl font-bold">Səlahiyyət modeli aktivdir</h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            Root dəyişdirilməz və bütün icazələrə malikdir. Admin imkanları isə
            rol icazələri ilə məhdudlaşdırılır.
          </p>
          <Link
            className="mt-6 inline-flex rounded-xl bg-indigo-500 px-4 py-2 text-sm font-bold"
            to="/admin/access-control"
          >
            IAM idarəetməsinə keç
          </Link>
        </article>
      </section>
    </div>
  );
}
