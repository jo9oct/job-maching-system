export type AuthRole = "user" | "employer" | "admin";

const ROLE_HOME: Record<AuthRole, string> = {
  user: "/feed",
  employer: "/employer",
  admin: "/admin",
};

const PENDING_REDIRECT_KEY = "goldhire:auth-return-to";

const isSafePath = (path: unknown): path is string =>
  typeof path === "string" &&
  path.startsWith("/") &&
  !path.startsWith("//") &&
  !path.includes("\\");

const getRedirectPath = (state: unknown): string | null => {
  if (!state || typeof state !== "object" || !("from" in state)) return null;

  const from = state.from;
  if (!from || typeof from !== "object" || !("pathname" in from) || !isSafePath(from.pathname)) {
    return null;
  }

  const search = "search" in from && typeof from.search === "string" && from.search.startsWith("?")
    ? from.search
    : "";
  const hash = "hash" in from && typeof from.hash === "string" && from.hash.startsWith("#")
    ? from.hash
    : "";
  return `${from.pathname}${search}${hash}`;
};

export const getRoleHome = (role: AuthRole): string => ROLE_HOME[role];

export const getActiveRole = (selectedRole: AuthRole, accountRoles: AuthRole[]): AuthRole => {
  if (accountRoles.includes("admin")) return "admin";
  if (accountRoles.includes(selectedRole)) return selectedRole;
  return accountRoles[0] ?? selectedRole;
};

export const getPostLoginDestination = (state: unknown, role: AuthRole): string =>
  role === "admin" ? getRoleHome(role) : getRedirectPath(state) || getRoleHome(role);

export const savePendingAuthRedirect = (state: unknown): void => {
  const destination = getRedirectPath(state);
  if (!destination) {
    sessionStorage.removeItem(PENDING_REDIRECT_KEY);
    return;
  }
  sessionStorage.setItem(PENDING_REDIRECT_KEY, destination);
};

export const consumePendingAuthRedirect = (role: AuthRole): string => {
  const destination = sessionStorage.getItem(PENDING_REDIRECT_KEY);
  sessionStorage.removeItem(PENDING_REDIRECT_KEY);
  if (role === "admin") return getRoleHome(role);
  return isSafePath(destination) ? destination : getRoleHome(role);
};
