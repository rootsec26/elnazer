SET search_path TO public;

DELETE FROM public.student_profiles a USING public.student_profiles b 
WHERE a.id < b.id AND a.user_id = b.user_id;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_schema = 'public' 
          AND table_name = 'student_profiles' 
          AND constraint_type = 'UNIQUE'
          AND constraint_name = 'student_profiles_user_id_key'
    ) THEN
        ALTER TABLE public.student_profiles ADD CONSTRAINT student_profiles_user_id_key UNIQUE (user_id);
    END IF;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Could not add unique constraint: %', SQLERRM;
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    v_first_name TEXT;
    v_last_name TEXT;
    v_student_phone TEXT;
    v_parent_phone TEXT;
    v_username TEXT;
    v_full_name TEXT;
BEGIN
    v_first_name := COALESCE(NEW.raw_user_meta_data->>'first_name', '');
    v_last_name := COALESCE(NEW.raw_user_meta_data->>'last_name', '');
    v_student_phone := COALESCE(NEW.raw_user_meta_data->>'student_phone', '');
    v_parent_phone := COALESCE(NEW.raw_user_meta_data->>'parent_phone', '');
    v_username := COALESCE(
        NEW.raw_user_meta_data->>'username',
        NEW.raw_user_meta_data->>'email',
        split_part(NEW.email, '@', 1)
    );
    v_full_name := COALESCE(
        NEW.raw_user_meta_data->>'full_name',
        NULLIF(trim(v_first_name || ' ' || v_last_name), ''),
        NEW.raw_user_meta_data->>'name',
        split_part(NEW.email, '@', 1)
    );

    BEGIN
        INSERT INTO public.profiles (
            id,
            email,
            username,
            full_name,
            first_name,
            last_name,
            student_phone,
            parent_phone,
            role,
            avatar_url
        )
        VALUES (
            NEW.id,
            NEW.email,
            v_username,
            v_full_name,
            v_first_name,
            v_last_name,
            v_student_phone,
            v_parent_phone,
            COALESCE(NEW.raw_user_meta_data->>'role', 'student'),
            NEW.raw_user_meta_data->>'avatar_url'
        )
        ON CONFLICT (id) DO UPDATE SET
            email = EXCLUDED.email,
            username = EXCLUDED.username,
            full_name = EXCLUDED.full_name,
            first_name = EXCLUDED.first_name,
            last_name = EXCLUDED.last_name,
            student_phone = EXCLUDED.student_phone,
            parent_phone = EXCLUDED.parent_phone,
            avatar_url = EXCLUDED.avatar_url,
            updated_at = NOW();
    EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Failed to insert user profile: %', SQLERRM;
    END;

    BEGIN
        IF v_first_name <> '' AND v_student_phone <> '' THEN
            INSERT INTO public.student_profiles (
                user_id,
                first_name,
                last_name,
                student_phone,
                parent_phone,
                academic_level,
                secondary_level
            )
            VALUES (
                NEW.id,
                v_first_name,
                v_last_name,
                v_student_phone,
                v_parent_phone,
                NEW.raw_user_meta_data->>'academic_level',
                NEW.raw_user_meta_data->>'secondary_level'
            )
            ON CONFLICT (user_id) DO UPDATE SET
                first_name = EXCLUDED.first_name,
                last_name = EXCLUDED.last_name,
                student_phone = EXCLUDED.student_phone,
                parent_phone = EXCLUDED.parent_phone,
                academic_level = EXCLUDED.academic_level,
                secondary_level = EXCLUDED.secondary_level,
                updated_at = NOW();
        END IF;
    EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Failed to insert student profile: %', SQLERRM;
    END;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();
    
DO $$
DECLARE
    r RECORD;
    v_first_name TEXT;
    v_last_name TEXT;
    v_student_phone TEXT;
    v_parent_phone TEXT;
    v_username TEXT;
    v_full_name TEXT;
BEGIN
    FOR r IN SELECT * FROM auth.users LOOP
        v_first_name := COALESCE(r.raw_user_meta_data->>'first_name', '');
        v_last_name := COALESCE(r.raw_user_meta_data->>'last_name', '');
        v_student_phone := COALESCE(r.raw_user_meta_data->>'student_phone', '');
        v_parent_phone := COALESCE(r.raw_user_meta_data->>'parent_phone', '');
        v_username := COALESCE(
            r.raw_user_meta_data->>'username',
            r.raw_user_meta_data->>'email',
            split_part(r.email, '@', 1)
        );
        v_full_name := COALESCE(
            r.raw_user_meta_data->>'full_name',
            NULLIF(trim(v_first_name || ' ' || v_last_name), ''),
            r.raw_user_meta_data->>'name',
            split_part(r.email, '@', 1)
        );

        BEGIN
            INSERT INTO public.profiles (id, email, username, full_name, first_name, last_name, student_phone, parent_phone, role, avatar_url)
            VALUES (r.id, r.email, v_username, v_full_name, v_first_name, v_last_name, v_student_phone, v_parent_phone, COALESCE(r.raw_user_meta_data->>'role', 'student'), r.raw_user_meta_data->>'avatar_url')
            ON CONFLICT (id) DO UPDATE SET
                email = EXCLUDED.email,
                username = EXCLUDED.username,
                full_name = EXCLUDED.full_name,
                first_name = EXCLUDED.first_name,
                last_name = EXCLUDED.last_name,
                student_phone = EXCLUDED.student_phone,
                parent_phone = EXCLUDED.parent_phone;
        EXCEPTION WHEN OTHERS THEN
            NULL;
        END;

        BEGIN
            IF v_first_name <> '' AND v_student_phone <> '' THEN
                INSERT INTO public.student_profiles (user_id, first_name, last_name, student_phone, parent_phone, academic_level, secondary_level)
                VALUES (r.id, v_first_name, v_last_name, v_student_phone, v_parent_phone, r.raw_user_meta_data->>'academic_level', r.raw_user_meta_data->>'secondary_level')
                ON CONFLICT (user_id) DO UPDATE SET
                    first_name = EXCLUDED.first_name,
                    last_name = EXCLUDED.last_name,
                    student_phone = EXCLUDED.student_phone,
                    parent_phone = EXCLUDED.parent_phone;
            END IF;
        EXCEPTION WHEN OTHERS THEN
            NULL;
        END;
    END LOOP;
END $$;
