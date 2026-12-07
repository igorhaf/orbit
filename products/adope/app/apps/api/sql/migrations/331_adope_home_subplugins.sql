-- Home areas are independently configurable, but preserve the existing CMS
-- home record and revision history as the published document source.
INSERT INTO plugin_settings(plugin_id,enabled) VALUES
 ('adope-homepage',true),
 ('adope-courses',true),
 ('adope-membership',true),
 ('adope-faq',true),
 ('adope-site-assets',true)
ON CONFLICT(plugin_id) DO NOTHING;

INSERT INTO plugin_installations(plugin_id,installed) VALUES
 ('adope-homepage',true),
 ('adope-courses',true),
 ('adope-membership',true),
 ('adope-faq',true),
 ('adope-site-assets',true)
ON CONFLICT(plugin_id) DO NOTHING;

-- Keep the homepage editor manageable by standard CMS editors while preserving
-- least privilege: users get read access and administrative roles can write.
UPDATE access_roles
SET permissions=ARRAY(SELECT DISTINCT unnest(permissions||ARRAY[
 'adope.homepage.read','adope.courses.read','adope.membership.read','adope.faq.read','adope.assets.read'
]))
WHERE id='user';

UPDATE access_roles
SET permissions=ARRAY(SELECT DISTINCT unnest(permissions||ARRAY[
 'adope.homepage.read','adope.homepage.write',
 'adope.courses.read','adope.courses.write',
 'adope.membership.read','adope.membership.write',
 'adope.faq.read','adope.faq.write',
 'adope.assets.read','adope.assets.write'
]))
WHERE id IN ('administrator','platform_admin');
