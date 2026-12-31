import { redirect } from "next/navigation";

import { HOME_BY_ROLE } from "@/lib/auth/roles";
import { getSession } from "@/server/session";

export default async function Page() {
  const { user } = await getSession();
  redirect(HOME_BY_ROLE[user.role]);
}
