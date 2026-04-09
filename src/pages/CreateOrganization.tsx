import { useNavigate } from "react-router-dom";
import { OrganizationCreationForm } from "@/components/organizations/OrganizationCreationForm";
import PageHeader from "@/components/layout/PageHeader";
import { PageBackButton } from "@/components/shared/PageBackButton";

export default function CreateOrganization() {
  const navigate = useNavigate();

  return (
    <>
      <PageHeader />
      <div className="min-h-screen bg-background pt-20">
        <div className="border-b">
          <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
            <h2 className="text-2xl font-bold">Create Organization</h2>
            <PageBackButton label="Back" variant="ghost" />
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 py-8">
          <OrganizationCreationForm />
        </div>
      </div>
    </>
  );
}
