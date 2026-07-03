export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return res.status(500).json({
      error: 'SUPABASE_SERVICE_ROLE_KEY not set in Vercel environment variables.',
      hint: 'Go to Vercel Dashboard → Project Settings → Environment Variables and add SUPABASE_SERVICE_ROLE_KEY with the value from Supabase Dashboard → Settings → API → service_role key.',
    });
  }

  try {
    const { email, password, full_name, academic_year } = req.body;

    if (!email || !password || !full_name || !academic_year) {
      return res.status(400).json({
        error: 'Missing required fields: email, password, full_name, academic_year',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const response = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name, academic_year },
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({ error: data.msg || data.error || data.message || 'Failed to create user via Admin API' });
    }

    return res.status(200).json({ user: data });
  } catch (err: any) {
    console.error('Signup error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
