-- Padroniza os tipos da caixa de entrada do CORREIO.
UPDATE anitos_private_messages SET message_type='mail' WHERE message_type='general';
UPDATE anitos_private_messages SET message_type='system' WHERE message_type IN ('account','security');
ALTER TABLE anitos_private_messages DROP CONSTRAINT IF EXISTS anitos_private_messages_message_type_check;
ALTER TABLE anitos_private_messages ADD CONSTRAINT anitos_private_messages_message_type_check
  CHECK (message_type IN ('mail','system','moderation'));
