ALTER TABLE user_appearance ADD COLUMN skin_color TEXT NOT NULL DEFAULT '#f6d2b3' CHECK(length(skin_color)=7 AND skin_color GLOB '#[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F]');
ALTER TABLE user_appearance ADD COLUMN eye_style TEXT NOT NULL DEFAULT 'clasicos' CHECK(eye_style IN ('clasicos','almendrados','rimel','ojeras','dormidos'));
