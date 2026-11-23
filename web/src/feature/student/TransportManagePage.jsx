import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  BusFront,
  Check,
  Clock3,
  Pencil,
  Plus,
  Route,
  UserRound,
} from "lucide-react";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { InputField } from "../../components/ui/InputField.jsx";
import { LoadingState } from "../../components/ui/LoadingState.jsx";
import { RetryState } from "../../components/ui/RetryState.jsx";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import {
  createTransportResource,
  getTransportResources,
  updateTransportResource,
} from "../../lib/studentsApi.js";
import { useAuth } from "../../lib/useAuth.js";
import { ModalShell } from "./StudentForm.jsx";

const resourceTabs = [
  { key: "routes", label: "Routes", icon: Route },
  { key: "vehicles", label: "Vehicles", icon: BusFront },
  { key: "drivers", label: "Drivers", icon: UserRound },
  { key: "shifts", label: "Shifts", icon: Clock3 },
];

const resourceTitles = {
  routes: "route",
  vehicles: "vehicle",
  drivers: "driver",
  shifts: "shift",
};

const controlClass =
  "min-h-12 w-full rounded-xl border border-line bg-white px-4 text-sm text-deep outline-none transition focus:border-forest focus:ring-4 focus:ring-mint";

function getFields(resource, values, resources) {
  const activeFlag = {
    name: "isActive",
    label: "Status",
    type: "select",
    options: [
      { value: "true", label: "Active" },
      { value: "false", label: "Inactive" },
    ],
  };
  const fields = {
    drivers: [
      { name: "fullName", label: "Driver name", required: true },
      {
        name: "phone",
        label: "Phone number",
        required: true,
        inputMode: "tel",
      },
      { name: "licenseNumber", label: "Driving licence number" },
      ...(values.id ? [activeFlag] : []),
    ],
    vehicles: [
      { name: "registration", label: "Vehicle registration", required: true },
      { name: "make", label: "Make" },
      { name: "model", label: "Model" },
      {
        name: "capacity",
        label: "Passenger capacity",
        type: "number",
        min: 1,
        max: 100,
        required: true,
      },
      {
        name: "driverId",
        label: "Assigned driver",
        type: "select",
        options: [
          { value: "", label: "No driver assigned" },
          ...resources.drivers
            .filter(
              (driver) => driver.isActive || driver.id === values.driverId,
            )
            .map((driver) => ({
              value: driver.id,
              label: `${driver.fullName} · ${driver.phone}`,
            })),
        ],
      },
      ...(values.id ? [activeFlag] : []),
    ],
    shifts: [
      { name: "name", label: "Shift name", required: true },
      {
        name: "startTime",
        label: "Start time",
        type: "time",
        required: true,
      },
      { name: "endTime", label: "End time", type: "time", required: true },
      ...(values.id ? [activeFlag] : []),
    ],
    routes: [
      { name: "name", label: "Route name", required: true },
      { name: "description", label: "Description" },
      {
        name: "vehicleId",
        label: "Assigned vehicle",
        type: "select",
        required: true,
        options: [
          { value: "", label: "Select vehicle" },
          ...resources.vehicles
            .filter(
              (vehicle) => vehicle.isActive || vehicle.id === values.vehicleId,
            )
            .map((vehicle) => ({
              value: vehicle.id,
              label: `${vehicle.registration} · ${vehicle.capacity} seats`,
            })),
        ],
      },
      {
        name: "shiftId",
        label: "Transport shift",
        type: "select",
        required: true,
        options: [
          { value: "", label: "Select shift" },
          ...resources.shifts
            .filter((shift) => shift.isActive || shift.id === values.shiftId)
            .map((shift) => ({
              value: shift.id,
              label: `${shift.name} · ${shift.startTime.slice(0, 5)}–${shift.endTime.slice(0, 5)}`,
            })),
        ],
      },
      ...(values.id ? [activeFlag] : []),
    ],
  };
  return fields[resource];
}

function ResourceForm({
  resource,
  initial,
  resources,
  saving,
  onCancel,
  onSubmit,
}) {
  const [values, setValues] = useState(() => ({
    ...initial,
    isActive: initial.isActive === false ? "false" : "true",
    capacity: initial.capacity === undefined ? "" : String(initial.capacity),
    driverId: initial.driverId || "",
    vehicleId: initial.vehicleId || "",
    shiftId: initial.shiftId || "",
  }));
  const fields = getFields(resource, values, resources);
  const setField = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const body = { ...values };
        delete body.id;
        if (body.capacity !== undefined && body.capacity !== "") {
          body.capacity = Number(body.capacity);
        }
        if (body.isActive !== undefined)
          body.isActive = body.isActive === "true";
        if (body.driverId === "") body.driverId = null;
        if (body.licenseNumber === "") body.licenseNumber = null;
        if (body.description === "") body.description = null;
        if (body.make === "") body.make = null;
        if (body.model === "") body.model = null;
        onSubmit(body);
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) =>
          field.type === "select" ? (
            <label
              key={field.name}
              className="grid gap-1.5 text-xs font-semibold text-deep"
            >
              {field.label}
              <select
                className={controlClass}
                value={values[field.name] || ""}
                onChange={setField(field.name)}
                required={field.required}
              >
                {field.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <InputField
              key={field.name}
              label={field.label}
              type={field.type || "text"}
              value={values[field.name] ?? ""}
              onChange={setField(field.name)}
              required={field.required}
              min={field.min}
              max={field.max}
              maxLength={field.type === "time" ? undefined : 250}
              inputMode={field.inputMode}
            />
          ),
        )}
      </div>
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-11 w-full rounded-xl border border-line px-4 text-sm font-semibold text-deep transition hover:bg-page sm:min-h-10 sm:w-auto"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 text-sm font-bold text-on-forest transition hover:bg-forest-dark disabled:opacity-50 sm:min-h-10 sm:w-auto"
        >
          {saving ? "Saving…" : <Check aria-hidden="true" className="size-4" />}
          {saving
            ? ""
            : initial.id
              ? "Save changes"
              : `Create ${resourceTitles[resource]}`}
        </button>
      </div>
    </form>
  );
}

function resourceName(resource, item) {
  if (resource === "drivers") return item.fullName;
  if (resource === "vehicles") return item.registration;
  return item.name;
}

function resourceDescription(resource, item) {
  if (resource === "drivers") {
    return [item.phone, item.licenseNumber && `Licence ${item.licenseNumber}`]
      .filter(Boolean)
      .join(" · ");
  }
  if (resource === "vehicles") {
    return [
      [item.make, item.model].filter(Boolean).join(" "),
      `${item.capacity} seats`,
      item.driverName || "No driver assigned",
    ]
      .filter(Boolean)
      .join(" · ");
  }
  if (resource === "shifts") {
    return `${item.startTime.slice(0, 5)} – ${item.endTime.slice(0, 5)}`;
  }
  return [
    item.description,
    item.vehicleRegistration,
    item.shiftName,
    item.driverName || "No driver assigned",
  ]
    .filter(Boolean)
    .join(" · ");
}

export function TransportManagePage() {
  const actor = useAuth((state) => state.user);
  const queryClient = useQueryClient();
  const [resource, setResource] = useState("routes");
  const [editing, setEditing] = useState(null);
  const schoolId =
    actor?.role === "SUPER_ADMIN" && !actor.isImpersonated
      ? window.sessionStorage.getItem("schoolSmisSupportSchoolId") || ""
      : actor?.schoolId || "";
  const resourcesQuery = useQuery({
    queryKey: ["students", schoolId, "transport-resources"],
    queryFn: ({ signal }) => getTransportResources(schoolId, { signal }),
    enabled: Boolean(schoolId),
  });
  const resources = resourcesQuery.data?.data || {
    drivers: [],
    vehicles: [],
    routes: [],
    shifts: [],
  };
  const saveMutation = useMutation({
    mutationFn: ({ body, id, type }) =>
      id
        ? updateTransportResource(type, id, body, schoolId)
        : createTransportResource(type, body, schoolId),
    onSuccess: async () => {
      setEditing(null);
      notifySuccess("Transport details saved.");
      await queryClient.invalidateQueries({
        queryKey: ["students", schoolId, "transport-resources"],
      });
      await queryClient.invalidateQueries({
        queryKey: ["students", schoolId, "transport"],
      });
    },
    onError: notifyError,
  });

  if (!schoolId) {
    return (
      <PageContainer width="wide">
        <p className="rounded-3xl border border-line bg-white px-5 py-14 text-center text-sm text-muted">
          Choose a school in the top navigation to manage transport.
        </p>
      </PageContainer>
    );
  }

  const entries = resources[resource] || [];
  const activeEntries = entries.filter((entry) => entry.isActive).length;
  const Icon = resourceTabs.find((tab) => tab.key === resource)?.icon || Route;
  const canCreateRoute =
    resources.vehicles.some((vehicle) => vehicle.isActive) &&
    resources.shifts.some((shift) => shift.isActive);
  const openCreateForm = (type) => {
    setResource(type);
    setEditing({});
  };

  return (
    <PageContainer width="wide" className="space-y-5">
      <header className="flex flex-col gap-4 rounded-3xl border border-line/80 bg-gradient-to-br from-white via-white to-mint/20 p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <Link
            to="/transport"
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-forest"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            Transport register
          </Link>
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-forest text-on-forest shadow-sm">
              <BusFront aria-hidden="true" className="size-5" />
            </span>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-deep">
                Manage fleet
              </h1>
              <p className="mt-0.5 text-sm text-muted">
                Set up routes, register vehicles and drivers, and define shifts.
              </p>
            </div>
          </div>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
          {resource === "routes" || resource === "vehicles" ? (
            <>
              {["vehicles", "routes"].map((type) => {
                const isRoute = type === "routes";
                const disabled = isRoute && !canCreateRoute;
                return (
                  <button
                    type="button"
                    key={type}
                    onClick={() => openCreateForm(type)}
                    disabled={disabled}
                    title={
                      disabled
                        ? "Create an active vehicle and shift before adding a route."
                        : undefined
                    }
                    className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto ${
                      isRoute
                        ? "bg-forest text-on-forest hover:bg-forest-dark"
                        : "border border-line bg-white text-forest hover:bg-mint/30"
                    }`}
                  >
                    <Plus aria-hidden="true" className="size-4" />
                    Add {resourceTitles[type]}
                  </button>
                );
              })}
              {!canCreateRoute ? (
                <button
                  type="button"
                  onClick={() => openCreateForm("shifts")}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-forest transition hover:bg-mint/30 sm:w-auto"
                >
                  <Plus aria-hidden="true" className="size-4" />
                  Add shift
                </button>
              ) : null}
            </>
          ) : (
            <button
              type="button"
              onClick={() => openCreateForm(resource)}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 text-sm font-bold text-on-forest transition hover:bg-forest-dark sm:w-auto"
            >
              <Plus aria-hidden="true" className="size-4" />
              Add {resourceTitles[resource]}
            </button>
          )}
        </div>
      </header>

      <section
        aria-label="Transport management summary"
        className="grid gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4"
      >
        {resourceTabs.map(({ key, label, icon: CardIcon }) => {
          const items = resources[key] || [];
          return (
            <button
              type="button"
              key={key}
              onClick={() => {
                setResource(key);
                setEditing(null);
              }}
              className={`flex min-w-0 items-center gap-3 rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                resource === key
                  ? "border-forest/40 ring-2 ring-mint"
                  : "border-line/80"
              }`}
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-mint/60 text-forest">
                <CardIcon aria-hidden="true" className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold text-muted">
                  {label}
                </span>
                <span className="mt-0.5 block text-2xl font-bold leading-tight text-deep">
                  {resourcesQuery.isPending ? "—" : items.length}
                </span>
                <span className="block truncate text-[11px] text-muted">
                  {items.filter((item) => item.isActive).length} active
                </span>
              </span>
            </button>
          );
        })}
      </section>

      <section className="overflow-hidden rounded-3xl border border-line/80 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-line bg-page/50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-mint/60 text-forest">
              <Icon aria-hidden="true" className="size-5" />
            </span>
            <div>
              <h2 className="font-bold capitalize text-deep">
                {resourceTitles[resource]} register
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {entries.length} total · {activeEntries} active
              </p>
            </div>
          </div>
          {resource === "routes" && !canCreateRoute ? (
            <p className="text-xs text-muted">
              Routes need an active vehicle and shift. Use “Add shift” above to
              set up a shift.
            </p>
          ) : null}
        </div>

        {resourcesQuery.isPending ? (
          <LoadingState label="Loading transport setup…" />
        ) : resourcesQuery.isError ? (
          <RetryState
            label="Transport setup unavailable"
            onRetry={() => resourcesQuery.refetch()}
          />
        ) : entries.length ? (
          <ul className="divide-y divide-line/70">
            {entries.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-3 px-4 py-4 transition hover:bg-page/50 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                      item.isActive
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {resource === "routes" ? (
                      <Route aria-hidden="true" className="size-4" />
                    ) : resource === "vehicles" ? (
                      <BusFront aria-hidden="true" className="size-4" />
                    ) : resource === "drivers" ? (
                      <UserRound aria-hidden="true" className="size-4" />
                    ) : (
                      <Clock3 aria-hidden="true" className="size-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-deep">
                      {resourceName(resource, item)}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {resourceDescription(resource, item)}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 sm:justify-end">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      item.isActive
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {item.isActive ? "Active" : "Inactive"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditing(item)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-semibold text-forest transition hover:bg-mint/30 sm:min-h-9"
                  >
                    <Pencil aria-hidden="true" className="size-3.5" />
                    Edit
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="grid min-h-56 place-items-center px-6 py-10 text-center">
            <div>
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-mint/50 text-forest">
                {resource === "routes" ? (
                  <Route aria-hidden="true" className="size-6" />
                ) : resource === "vehicles" ? (
                  <BusFront aria-hidden="true" className="size-6" />
                ) : resource === "drivers" ? (
                  <UserRound aria-hidden="true" className="size-6" />
                ) : (
                  <Clock3 aria-hidden="true" className="size-6" />
                )}
              </span>
              <h3 className="mt-3 text-base font-bold text-deep">
                No {resource} registered
              </h3>
              <p className="mt-1 text-sm text-muted">
                Add your first {resourceTitles[resource]} to configure student
                transport.
              </p>
              <button
                type="button"
                onClick={() => openCreateForm(resource)}
                disabled={resource === "routes" && !canCreateRoute}
                className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-forest px-4 text-sm font-bold text-on-forest transition hover:bg-forest-dark disabled:opacity-50"
              >
                <Plus aria-hidden="true" className="size-4" />
                Add {resourceTitles[resource]}
              </button>
            </div>
          </div>
        )}
      </section>

      {editing ? (
        <ModalShell
          eyebrow="Fleet management"
          title={`${editing.id ? "Edit" : "Add"} ${resourceTitles[resource]}`}
          description={
            resource === "routes"
              ? "Choose an active vehicle and shift. The vehicle’s assigned driver will serve this route."
              : `Register and manage this transport ${resourceTitles[resource]}.`
          }
          onClose={() => setEditing(null)}
        >
          <ResourceForm
            key={`${resource}-${editing.id || "new"}`}
            resource={resource}
            initial={editing}
            resources={resources}
            saving={saveMutation.isPending}
            onCancel={() => setEditing(null)}
            onSubmit={(body) =>
              saveMutation.mutate({
                body,
                id: editing.id,
                type: resource,
              })
            }
          />
        </ModalShell>
      ) : null}
    </PageContainer>
  );
}

export default TransportManagePage;
