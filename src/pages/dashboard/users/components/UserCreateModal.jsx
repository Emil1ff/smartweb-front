import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { createUser } from "@/store/slices/usersSlice";

export function UserCreateModal({ onCreated, onClose }) {
  const dispatch = useDispatch();
  const roles = useSelector((state) => state.iam.roles).filter(
    (role) => role.isActive,
  );
  const busy = useSelector((state) => state.users.mutationStatus) === "loading";
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    firstName: "",
    lastName: "",
    roleIds: [],
  });

  function toggleRole(id) {
    setForm({
      ...form,
      roleIds: form.roleIds.includes(id)
        ? form.roleIds.filter((roleId) => roleId !== id)
        : [...form.roleIds, id],
    });
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    const input = {
      username: form.username.trim(),
      email: form.email.trim().toLowerCase(),
      password: form.password,
      roleIds: form.roleIds,
    };
    if (form.firstName.trim()) input.firstName = form.firstName.trim();
    if (form.lastName.trim()) input.lastName = form.lastName.trim();
    try {
      await dispatch(createUser(input)).unwrap();
      onCreated();
    } catch (requestError) {
      setError(requestError?.message ?? "İstifadəçi yaradılmadı.");
    }
  }

  return (
    <Modal
      description="Hesabı yaradın və ilkin rolları təyin edin."
      onClose={onClose}
      title="Yeni istifadəçi"
    >
      <form className="space-y-4 p-6" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Ad"
            value={form.firstName}
            onChange={(firstName) => setForm({ ...form, firstName })}
          />
          <Field
            label="Soyad"
            value={form.lastName}
            onChange={(lastName) => setForm({ ...form, lastName })}
          />
        </div>
        <Field
          label="Username"
          minLength={3}
          required
          value={form.username}
          onChange={(username) => setForm({ ...form, username })}
        />
        <Field
          label="E-poçt"
          required
          type="email"
          value={form.email}
          onChange={(email) => setForm({ ...form, email })}
        />
        <Field
          label="Müvəqqəti şifrə"
          minLength={12}
          required
          type="password"
          value={form.password}
          onChange={(password) => setForm({ ...form, password })}
        />
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">
            İlkin rollar
          </legend>
          <div className="grid gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            {roles.map((role) => {
              const customer = role.normalizedName === "CUSTOMER";
              return (
                <label
                  className={`flex items-center gap-3 rounded-lg p-2 text-sm ${customer ? "bg-cyan-50 ring-1 ring-cyan-100" : ""}`}
                  key={role.id}
                >
                  <input
                    checked={form.roleIds.includes(role.id)}
                    className={`size-4 ${customer ? "accent-cyan-600" : "accent-blue-600"}`}
                    onChange={() => toggleRole(role.id)}
                    type="checkbox"
                  />
                  <span className="text-slate-700 dark:text-slate-200">
                    {role.name}
                    {customer && (
                      <small className="ml-2 rounded-full bg-cyan-100 px-2 py-0.5 text-[10px] font-bold text-cyan-800">
                        Owner Studio
                      </small>
                    )}
                  </span>
                  <small className="ml-auto text-slate-400">
                    {role.normalizedName}
                  </small>
                </label>
              );
            })}
          </div>
        </fieldset>
        {error && (
          <p
            className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            role="alert"
          >
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
          <Button onClick={onClose} variant="secondary">
            Ləğv et
          </Button>
          <Button disabled={busy} type="submit">
            {busy ? "Yaradılır..." : "İstifadəçi yarat"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function Field({ label, onChange, ...props }) {
  return (
    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
      {label}
      <input
        className="field mt-2 w-full"
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
    </label>
  );
}
