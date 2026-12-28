CREATE TABLE IF NOT EXISTS group_member_labels (
    group_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    label VARCHAR(20) NOT NULL,
    PRIMARY KEY (group_id, user_id)
);
