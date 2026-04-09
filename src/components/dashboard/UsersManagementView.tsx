import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { EditUserDialog } from './EditUserDialog';
import { ViewHeader } from '@/components/shared/headers/ViewHeader';

// EditingUser is the unified shape for user editing across the app
interface EditingUser {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  role: string;
  language_preference?: string;
  organization_id?: string | null;
}

interface Organization {
  id: string;
  name: string;
}

interface UsersManagementViewProps {
  users: EditingUser[];
  organizations: Organization[];
  onBack: () => void;
  editingUser: EditingUser | null;
  setEditingUser: (user: EditingUser | null) => void;
  deletingUserId: string | null;
  setDeletingUserId: (id: string | null) => void;
  onSaveUser: (user: EditingUser) => void;
  onDeleteUser: (id: string) => void;
  isSavingUser: boolean;
  isDeletingUser: boolean;
  onCreateUser: () => void;
}

export function UsersManagementView({
  users,
  organizations,
  onBack,
  editingUser,
  setEditingUser,
  deletingUserId,
  setDeletingUserId,
  onSaveUser,
  onDeleteUser,
  isSavingUser,
  isDeletingUser,
  onCreateUser,
}: UsersManagementViewProps) {
  const [userFilters, setUserFilters] = useState({
    searchTerm: '',
    roleFilter: 'all',
    organizationFilter: 'all',
  });
  const [userPagination, setUserPagination] = useState({
    currentPage: 1,
    itemsPerPage: 10,
  });

  // Simple filtering
  const filteredUsers = (users || []).filter((user: any) => {
    const matchesSearch = user.full_name?.toLowerCase().includes(userFilters.searchTerm.toLowerCase()) ||
                         user.email?.toLowerCase().includes(userFilters.searchTerm.toLowerCase());
    const matchesRole = userFilters.roleFilter === 'all' || user.role === userFilters.roleFilter;
    const matchesOrg = userFilters.organizationFilter === 'all' || user.organization_id === userFilters.organizationFilter;
    return matchesSearch && matchesRole && matchesOrg;
  });

  // Simple pagination
  const totalPages = Math.ceil(filteredUsers.length / userPagination.itemsPerPage);
  const startIndex = (userPagination.currentPage - 1) * userPagination.itemsPerPage;
  const endIndex = startIndex + userPagination.itemsPerPage;
  const paginatedUsers = filteredUsers.slice(startIndex, endIndex);

  // Reset pagination when filters change
  React.useEffect(() => {
    setUserPagination(prev => ({ ...prev, currentPage: 1 }));
  }, [userFilters]);

  return (
    <div className="space-y-6">
      <ViewHeader title="User Management" onBack={onBack} backPosition="right" backButtonLabel="Back to Dashboard" />
      
      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {/* Search Filter */}
            <div className="space-y-2">
              <label htmlFor="search-users" className="text-sm font-medium">Search</label>
              <Input
                id="search-users"
                placeholder="Search by name or email..."
                value={userFilters.searchTerm}
                onChange={(e) => setUserFilters(prev => ({ ...prev, searchTerm: e.target.value }))}
                className="h-9"
              />
            </div>

            {/* Role Filter */}
            <div className="space-y-2">
              <label htmlFor="filter-role" className="text-sm font-medium">Role</label>
              <select
                id="filter-role"
                value={userFilters.roleFilter}
                onChange={(e) => setUserFilters(prev => ({ ...prev, roleFilter: e.target.value }))}
                className="w-full h-9 px-3 border border-input rounded-md bg-background text-sm"
              >
                <option value="all">All Roles</option>
                <option value="swamiji">Swamiji</option>
                <option value="facilitator">Facilitator</option>
                <option value="organization_admin">Organization Admin</option>
                <option value="speaker">Speaker</option>
                <option value="seeker">Seeker</option>
                <option value="devotee">Devotee</option>
              </select>
            </div>

            {/* Organization Filter */}
            <div className="space-y-2">
              <label htmlFor="filter-org" className="text-sm font-medium">Organization</label>
              <select
                id="filter-org"
                value={userFilters.organizationFilter}
                onChange={(e) => setUserFilters(prev => ({ ...prev, organizationFilter: e.target.value }))}
                className="w-full h-9 px-3 border border-input rounded-md bg-background text-sm"
              >
                <option value="all">All Organizations</option>
                {organizations?.map((org: any) => (
                  <option key={org.id} value={org.id}>{org.name}</option>
                ))}
              </select>
            </div>

            {/* Reset Filters */}
            <div className="flex items-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setUserFilters({ searchTerm: '', roleFilter: 'all', organizationFilter: 'all' })}
                className="w-full"
              >
                Reset Filters
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Users Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>All Users</CardTitle>
              <CardDescription>
                Showing {paginatedUsers.length > 0 ? startIndex + 1 : 0}–{Math.min(endIndex, filteredUsers.length)} of {filteredUsers.length} users
              </CardDescription>
            </div>
            <Button onClick={onCreateUser}>
              <Plus className="h-4 w-4 mr-2" />
              Create User
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Organization</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedUsers?.map((user: any) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">{user.full_name}</TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>
                    <Badge>{user.role}</Badge>
                  </TableCell>
                  <TableCell>{organizations?.find((org: any) => org.id === user.organization_id)?.name || '—'}</TableCell>
                  <TableCell>{new Date(user.created_at).toLocaleDateString()}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex gap-2 justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setEditingUser(user)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDeletingUserId(user.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {filteredUsers.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              No users found matching your filters
            </div>
          )}

          {/* Pagination Controls */}
          {filteredUsers.length > 0 && (
            <div className="flex items-center justify-between pt-4 border-t">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Items per page:</span>
                <select
                  value={userPagination.itemsPerPage}
                  onChange={(e) => {
                    setUserPagination(prev => ({ ...prev, itemsPerPage: parseInt(e.target.value), currentPage: 1 }));
                  }}
                  className="h-8 px-2 border border-input rounded-md bg-background text-sm"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setUserPagination(prev => ({ ...prev, currentPage: Math.max(1, prev.currentPage - 1) }))}
                  disabled={userPagination.currentPage === 1}
                >
                  ← Previous
                </Button>

                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (userPagination.currentPage <= 3) {
                      pageNum = i + 1;
                    } else if (userPagination.currentPage >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = userPagination.currentPage - 2 + i;
                    }
                    return (
                      <Button
                        key={pageNum}
                        variant={userPagination.currentPage === pageNum ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setUserPagination(prev => ({ ...prev, currentPage: pageNum }))}
                        className="w-8 h-8 p-0"
                      >
                        {pageNum}
                      </Button>
                    );
                  })}
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setUserPagination(prev => ({ ...prev, currentPage: Math.min(totalPages, prev.currentPage + 1) }))}
                  disabled={userPagination.currentPage === totalPages}
                >
                  Next →
                </Button>
              </div>

              <div className="text-sm text-muted-foreground">
                Page {userPagination.currentPage} of {totalPages}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit User Dialog */}
      <EditUserDialog
        editingUser={editingUser}
        setEditingUser={setEditingUser}
        organizations={organizations || []}
        onSave={onSaveUser}
        isLoading={isSavingUser}
      />

      {/* Delete User Confirmation */}
      <AlertDialog open={!!deletingUserId} onOpenChange={() => setDeletingUserId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the user and all associated data. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deletingUserId && onDeleteUser(deletingUserId)} disabled={isDeletingUser}>
              {isDeletingUser ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
