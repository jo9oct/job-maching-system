import type { ReactNode } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PublicLayout } from "@/components/layout/PublicLayout";
import type { RightVariant } from "@/components/layout/RightSidebar";

type Props = {
  children: ReactNode;
  isPublic: boolean;
  title: string;
  description: string;
  right?: boolean;
  rightVariant?: RightVariant;
};

export const PublicOrAppLayout = ({
  children,
  isPublic,
  title,
  description,
  right = true,
  rightVariant = "feed",
}: Props) =>
  isPublic ? (
    <PublicLayout title={title} description={description}>{children}</PublicLayout>
  ) : (
    <AppLayout right={right} rightVariant={rightVariant}>{children}</AppLayout>
  );
