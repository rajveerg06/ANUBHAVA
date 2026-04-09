import { useNavigate } from "react-router-dom";
import { UserProfile } from "@/components/profile/UserProfile";
import PageHeader from "@/components/layout/PageHeader";
import { PageTitle } from "@/components/shared/PageTitle";

const Profile = () => {

  return (
    <>
      <PageHeader />
      <div className="min-h-screen w-full bg-background pt-20">
        <main className="w-full max-w-4xl mx-auto px-4 py-8">
          <PageTitle title="My Profile" />
          <UserProfile />
        </main>
      </div>
    </>
  );
};

export default Profile;
