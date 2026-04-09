import CommunityForum from "@/components/community/CommunityForum";
import PageHeader from "@/components/layout/PageHeader";

export default function Community() {
  return (
    <>
      <PageHeader />
      <div className="min-h-screen bg-background pt-20">
        <CommunityForum />
      </div>
    </>
  );
}