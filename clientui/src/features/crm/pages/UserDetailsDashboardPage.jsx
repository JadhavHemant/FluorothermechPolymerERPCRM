import { useMemo } from "react";
import { useParams } from "react-router-dom";
import UserDetailsCrmDashboard from "../components/UserDetailsCrmDashboard";
import { canAccessAdminPortal, getSessionUser } from "../../../utils/sessionUser";

export default function UserDetailsDashboardPage() {
  const { userId } = useParams();
  const sessionUser = useMemo(() => getSessionUser() || {}, []);
  const isAdminPortal = canAccessAdminPortal();
  const resolvedUserId = userId || sessionUser.userId || sessionUser.UserId || sessionUser.id;

  return (
    <UserDetailsCrmDashboard
      userId={resolvedUserId}
      portal={isAdminPortal ? "admin" : "user"}
      backTo={userId && isAdminPortal ? "/Admin/HR/Users" : null}
    />
  );
}
