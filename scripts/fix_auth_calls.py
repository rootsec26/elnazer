from pathlib import Path
path = Path('src/lib/supabase.ts')
text = path.read_text(encoding='utf-8')

old_pattern = '''    const currentUser = await supabase.auth.getUser();
    if (!currentUser.data.user) throw new Error('User not authenticated');

    let query = supabase
      .from('assistant_messages')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    // If userId is provided and user is admin, get messages for that user
    // Otherwise, get current user's messages
    if (userId && currentUser.data.user.id !== userId) {
      // Check if current user is admin
      const { data: userData } = await supabase.auth.getUser();
      const isAdmin = userData.user?.raw_user_meta_data?.role === 'admin';

      if (isAdmin) {
        query = query.eq('user_id', userId);
      } else {
        query = query.eq('user_id', currentUser.data.user.id);
      }
    } else {
      query = query.eq('user_id', currentUser.data.user.id);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;'''

new_pattern = '''    const currentUser = await getCurrentUser();
    if (!currentUser) throw new Error('User not authenticated');

    let query = supabase
      .from('assistant_messages')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    // If userId is provided and user is admin, get messages for that user
    // Otherwise, get current user's messages
    if (userId && currentUser.id !== userId) {
      const isAdmin = currentUser.raw_user_meta_data?.role === 'admin';

      if (isAdmin) {
        query = query.eq('user_id', userId);
      } else {
        query = query.eq('user_id', currentUser.id);
      }
    } else {
      query = query.eq('user_id', currentUser.id);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;'''

# Replace both occurrences
count = text.count(old_pattern)
print(f'Found {count} occurrences of old pattern')
if count >= 2:
    # Replace first occurrence
    text = text.replace(old_pattern, new_pattern, 1)
    # Replace second occurrence
    text = text.replace(old_pattern, new_pattern, 1)
    print('Replaced both occurrences')
    
path.write_text(text, encoding='utf-8')
print('Patching complete')
