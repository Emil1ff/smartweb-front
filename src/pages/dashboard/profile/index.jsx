import {
  Camera,
  Check,
  Globe2,
  ImagePlus,
  Mail,
  MapPin,
  Save,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { env } from "@/configs";
import { authApi, profileApi } from "@/services/api";
import { replaceUser } from "@/store/slices/authSlice";

const emptyProfile = {
  firstName: "",
  lastName: "",
  avatar: "",
  birthDate: "",
  gender: "unspecified",
  timezone: "",
  country: "",
  city: "",
  address: "",
  postalCode: "",
  bio: "",
};
const editableProfileFields = [
  "firstName",
  "lastName",
  "birthDate",
  "gender",
  "timezone",
  "country",
  "city",
  "address",
  "postalCode",
  "bio",
];

export function ProfilePage() {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const language = useSelector((state) => state.ui.language);
  const [form, setForm] = useState(emptyProfile);
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const avatarInput = useRef(null);

  useEffect(() => {
    let active = true;
    profileApi
      .get(language, token)
      .then((response) => {
        if (active)
          setForm({
            ...emptyProfile,
            ...(response.data.profile ?? {}),
            birthDate: response.data.profile?.birthDate?.slice(0, 10) ?? "",
          });
      })
      .catch((error) => active && setMessage(error.message));
    return () => {
      active = false;
    };
  }, [language, token]);

  const name = useMemo(
    () =>
      [form.firstName, form.lastName].filter(Boolean).join(" ") ||
      user?.username ||
      user?.email,
    [form.firstName, form.lastName, user],
  );
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  const avatarSource = form.avatar
    ? form.avatar.startsWith("http")
      ? form.avatar
      : `${env.apiUrl}${form.avatar}`
    : "";

  function field(key) {
    return {
      value: form[key] ?? "",
      onChange: (event) =>
        setForm((current) => ({ ...current, [key]: event.target.value })),
    };
  }

  async function submit(event) {
    event.preventDefault();
    setStatus("loading");
    setMessage("");
    try {
      const payload = Object.fromEntries(
        editableProfileFields.map((key) => [key, form[key] || undefined]),
      );
      await profileApi.update(language, token, payload);
      const response = await authApi.me(language, token);
      dispatch(replaceUser(response.data.user));
      setStatus("succeeded");
      setMessage("Profil məlumatları yadda saxlanıldı.");
    } catch (error) {
      setStatus("failed");
      setMessage(error.message);
    }
  }

  async function uploadAvatar(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setStatus("loading");
    setMessage("");
    try {
      const response = await profileApi.uploadAvatar(language, token, file);
      setForm((current) => ({ ...current, ...response.data.profile }));
      const me = await authApi.me(language, token);
      dispatch(replaceUser(me.data.user));
      setStatus("succeeded");
      setMessage("Profil şəkli yeniləndi.");
    } catch (error) {
      setStatus("failed");
      setMessage(error.message);
    }
  }

  async function removeAvatar() {
    setStatus("loading");
    setMessage("");
    try {
      const response = await profileApi.removeAvatar(language, token);
      setForm((current) => ({ ...current, ...response.data.profile }));
      const me = await authApi.me(language, token);
      dispatch(replaceUser(me.data.user));
      setStatus("succeeded");
      setMessage("Profil şəkli silindi.");
    } catch (error) {
      setStatus("failed");
      setMessage(error.message);
    }
  }

  return (
    <div className="dashboard-page space-y-6">
      <section className="relative overflow-hidden rounded-[2rem] bg-slate-950 p-6 text-white shadow-2xl sm:p-8">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_10%,rgba(99,102,241,.35),transparent_32%),radial-gradient(circle_at_90%_75%,rgba(6,182,212,.23),transparent_34%)]" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="relative">
            {avatarSource ? (
              <img
                alt={name}
                className="size-24 rounded-3xl object-cover ring-4 ring-white/15"
                src={avatarSource}
              />
            ) : (
              <span className="grid size-24 place-items-center rounded-3xl bg-gradient-to-br from-indigo-500 to-cyan-500 text-3xl font-black ring-4 ring-white/15">
                {initials}
              </span>
            )}
            <button
              aria-label="Profil şəklini dəyiş"
              className="absolute -bottom-2 -right-2 grid size-10 place-items-center rounded-xl border-4 border-slate-950 bg-white text-slate-700 transition hover:bg-cyan-50 hover:text-cyan-700"
              disabled={status === "loading"}
              onClick={() => avatarInput.current?.click()}
              type="button"
            >
              <Camera className="size-4" />
            </button>
            <input
              accept="image/jpeg,image/png,image/gif,image/webp"
              className="hidden"
              onChange={uploadAvatar}
              ref={avatarInput}
              type="file"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-black uppercase tracking-[.2em] text-cyan-300">
              Şəxsi hesab
            </p>
            <h1 className="mt-2 truncate text-3xl font-black tracking-tight sm:text-4xl">
              {name}
            </h1>
            <p className="mt-2 flex items-center gap-2 text-sm text-slate-300">
              <Mail className="size-4" /> {user?.email}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {user?.roles?.map((role) => (
                <span
                  className="rounded-full border border-white/10 bg-white/10 px-3 py-1 text-[10px] font-black uppercase tracking-wider"
                  key={role.id ?? role.code}
                >
                  {role.name ?? role.code}
                </span>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:w-72">
            <ProfileStat
              icon={<ShieldCheck />}
              label="Hesab"
              value={user?.isActive === false ? "Deaktiv" : "Aktiv"}
            />
            <ProfileStat
              icon={<Check />}
              label="E-poçt"
              value={user?.emailVerified ? "Təsdiqli" : "Gözləyir"}
            />
          </div>
        </div>
      </section>

      <form className="grid gap-6 xl:grid-cols-[1fr_340px]" onSubmit={submit}>
        <section className="rounded-[1.75rem] border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950 sm:p-7">
          <div className="mb-6 flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">
              <UserRound className="size-5" />
            </span>
            <div>
              <h2 className="font-black text-slate-950 dark:text-white">
                Şəxsi məlumatlar
              </h2>
              <p className="text-xs text-slate-500">
                Profilinizi bütün panellər üçün yeniləyin.
              </p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Ad" {...field("firstName")} />
            <Input label="Soyad" {...field("lastName")} />
            <div className="sm:col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Profil şəkli
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                JPEG, PNG, GIF və ya WebP faylı seçin. Maksimum ölçü 5 MB.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-xs font-black text-white transition hover:bg-indigo-700 disabled:opacity-50"
                  disabled={status === "loading"}
                  onClick={() => avatarInput.current?.click()}
                  type="button"
                >
                  <ImagePlus className="size-4" />
                  Şəkil seç
                </button>
                {form.avatar && (
                  <button
                    className="inline-flex h-10 items-center gap-2 rounded-xl border border-red-200 bg-white px-4 text-xs font-black text-red-600 transition hover:bg-red-50 disabled:opacity-50 dark:bg-slate-950"
                    disabled={status === "loading"}
                    onClick={removeAvatar}
                    type="button"
                  >
                    <Trash2 className="size-4" />
                    Şəkli sil
                  </button>
                )}
              </div>
            </div>
            <Input label="Doğum tarixi" type="date" {...field("birthDate")} />
            <Select label="Cins" {...field("gender")}>
              <option value="unspecified">Qeyd edilməyib</option>
              <option value="male">Kişi</option>
              <option value="female">Qadın</option>
              <option value="other">Digər</option>
            </Select>
            <Input label="Şəhər" {...field("city")} />
            <Input
              label="Ölkə kodu"
              maxLength={2}
              placeholder="AZ"
              {...field("country")}
            />
            <Input
              label="Saat qurşağı"
              placeholder="Asia/Baku"
              {...field("timezone")}
            />
            <Input label="Poçt indeksi" {...field("postalCode")} />
            <Input
              label="Ünvan"
              className="sm:col-span-2"
              {...field("address")}
            />
            <label className="sm:col-span-2">
              <span className="mb-2 block text-xs font-bold text-slate-600 dark:text-slate-300">
                Haqqımda
              </span>
              <textarea
                className="field min-h-28 w-full resize-y"
                maxLength={1000}
                {...field("bio")}
              />
            </label>
          </div>
          {message && (
            <p
              className={`mt-5 rounded-xl px-4 py-3 text-xs font-semibold ${status === "failed" ? "bg-red-50 text-red-600 dark:bg-red-500/10" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10"}`}
            >
              {message}
            </p>
          )}
          <button
            className="mt-6 flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 text-xs font-black text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5 disabled:opacity-50 dark:shadow-indigo-950"
            disabled={status === "loading"}
            type="submit"
          >
            <Save className="size-4" />{" "}
            {status === "loading"
              ? "Yadda saxlanılır..."
              : "Dəyişiklikləri saxla"}
          </button>
        </section>
        <aside className="space-y-4">
          <InfoCard icon={<Mail />} label="E-poçt ünvanı" value={user?.email} />
          <InfoCard
            icon={<UserRound />}
            label="İstifadəçi adı"
            value={`@${user?.username}`}
          />
          <InfoCard
            icon={<Globe2 />}
            label="Dil və region"
            value={`${language.toUpperCase()} · ${form.timezone || "Saat qurşağı seçilməyib"}`}
          />
          <InfoCard
            icon={<MapPin />}
            label="Məkan"
            value={
              [form.city, form.country].filter(Boolean).join(", ") ||
              "Məkan əlavə edilməyib"
            }
          />
        </aside>
      </form>
    </div>
  );
}

function Input({ label, className = "", ...props }) {
  return (
    <label className={className}>
      <span className="mb-2 block text-xs font-bold text-slate-600 dark:text-slate-300">
        {label}
      </span>
      <input className="field w-full" {...props} />
    </label>
  );
}
function Select({ label, children, ...props }) {
  return (
    <label>
      <span className="mb-2 block text-xs font-bold text-slate-600 dark:text-slate-300">
        {label}
      </span>
      <select className="field w-full" {...props}>
        {children}
      </select>
    </label>
  );
}
function ProfileStat({ icon, label, value }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[.07] p-3">
      <span className="text-cyan-300 [&>svg]:size-4">{icon}</span>
      <p className="mt-3 text-[9px] font-black uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <strong className="text-xs">{value}</strong>
    </div>
  );
}
function InfoCard({ icon, label, value }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950">
      <span className="grid size-9 place-items-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-900 [&>svg]:size-4">
        {icon}
      </span>
      <p className="mt-3 text-[10px] font-black uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <p className="mt-1 break-words text-sm font-bold text-slate-800 dark:text-slate-100">
        {value}
      </p>
    </div>
  );
}

export default ProfilePage;
