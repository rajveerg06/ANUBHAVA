import React from 'react';
import OrganizationSearch from '@/components/search/OrganizationSearch';
import PageHeader from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';

const Organizations = () => {

  return (
    <>
      <PageHeader />
      <div className="min-h-screen bg-background pt-20">
        <div className="mb-6 px-4 max-w-7xl mx-auto flex items-center justify-between">
          <h2 className="text-2xl font-bold">Organizations</h2>
          <PageBackButton />
        </div>
        <OrganizationSearch />
      </div>
    </>
  );
};

export default Organizations;