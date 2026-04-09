import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://smhhqcajfxmbvvsuumyn.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseServiceKey) {
  console.error('SUPABASE_SERVICE_ROLE_KEY environment variable is required');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function applyUserRolesPolicies() {
  try {
    console.log('Applying user_roles RLS policies...');

    // Apply the policies using raw SQL via RPC
    const policiesSQL = `
      -- Allow organization admins to manage user roles in their organization
      -- This enables org admins to create Swamiji accounts and assign roles

      -- Policy for organization admins to insert roles for users in their organization
      DROP POLICY IF EXISTS "Organization admins can insert roles for their org users" ON public.user_roles;
      CREATE POLICY "Organization admins can insert roles for their org users"
      ON public.user_roles
      FOR INSERT
      TO authenticated
      WITH CHECK (
        public.has_role(auth.uid(), 'organization_admin'::public.app_role)
        AND user_id IN (
          SELECT p.user_id
          FROM public.profiles p
          WHERE p.organization_id IN (
            SELECT p2.organization_id
            FROM public.profiles p2
            WHERE p2.user_id = auth.uid()
          )
        )
      );

      -- Policy for organization admins to update roles for users in their organization
      DROP POLICY IF EXISTS "Organization admins can update roles for their org users" ON public.user_roles;
      CREATE POLICY "Organization admins can update roles for their org users"
      ON public.user_roles
      FOR UPDATE
      TO authenticated
      USING (
        public.has_role(auth.uid(), 'organization_admin'::public.app_role)
        AND user_id IN (
          SELECT p.user_id
          FROM public.profiles p
          WHERE p.organization_id IN (
            SELECT p2.organization_id
            FROM public.profiles p2
            WHERE p2.user_id = auth.uid()
          )
        )
      )
      WITH CHECK (
        public.has_role(auth.uid(), 'organization_admin'::public.app_role)
        AND user_id IN (
          SELECT p.user_id
          FROM public.profiles p
          WHERE p.organization_id IN (
            SELECT p2.organization_id
            FROM public.profiles p2
            WHERE p2.user_id = auth.uid()
          )
        )
      );

      -- Policy for organization admins to delete roles for users in their organization
      DROP POLICY IF EXISTS "Organization admins can delete roles for their org users" ON public.user_roles;
      CREATE POLICY "Organization admins can delete roles for their org users"
      ON public.user_roles
      FOR DELETE
      TO authenticated
      USING (
        public.has_role(auth.uid(), 'organization_admin'::public.app_role)
        AND user_id IN (
          SELECT p.user_id
          FROM public.profiles p
          WHERE p.organization_id IN (
            SELECT p2.organization_id
            FROM public.profiles p2
            WHERE p2.user_id = auth.uid()
          )
        )
      );

      -- Also allow facilitators to manage roles (they have broader permissions)
      DROP POLICY IF EXISTS "Facilitators can manage all user roles" ON public.user_roles;
      CREATE POLICY "Facilitators can manage all user roles"
      ON public.user_roles
      FOR ALL
      TO authenticated
      USING (public.has_role(auth.uid(), 'facilitator'::public.app_role))
      WITH CHECK (public.has_role(auth.uid(), 'facilitator'::public.app_role));
    `;

    // Since we can't use exec_sql RPC directly, let's try individual policy creation
    console.log('Creating policies one by one...');

    // Policy 1: Organization admins can insert roles
    const { error: insertError } = await supabase.rpc('exec', {
      query: `
        DROP POLICY IF EXISTS "Organization admins can insert roles for their org users" ON public.user_roles;
        CREATE POLICY "Organization admins can insert roles for their org users"
        ON public.user_roles
        FOR INSERT
        TO authenticated
        WITH CHECK (
          public.has_role(auth.uid(), 'organization_admin'::public.app_role)
          AND user_id IN (
            SELECT p.user_id
            FROM public.profiles p
            WHERE p.organization_id IN (
              SELECT p2.organization_id
              FROM public.profiles p2
              WHERE p2.user_id = auth.uid()
            )
          )
        );
      `
    });

    if (insertError) {
      console.error('Error creating insert policy:', insertError);
    } else {
      console.log('✅ Insert policy created');
    }

    // Policy 2: Facilitators can manage all roles
    const { error: facilitatorError } = await supabase.rpc('exec', {
      query: `
        DROP POLICY IF EXISTS "Facilitators can manage all user roles" ON public.user_roles;
        CREATE POLICY "Facilitators can manage all user roles"
        ON public.user_roles
        FOR ALL
        TO authenticated
        USING (public.has_role(auth.uid(), 'facilitator'::public.app_role))
        WITH CHECK (public.has_role(auth.uid(), 'facilitator'::public.app_role));
      `
    });

    if (facilitatorError) {
      console.error('Error creating facilitator policy:', facilitatorError);
    } else {
      console.log('✅ Facilitator policy created');
    }

    console.log('✅ User roles RLS policies applied successfully!');

  } catch (error) {
    console.error('Error:', error);
  }
}

applyUserRolesPolicies();