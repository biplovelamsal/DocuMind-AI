import { gql } from '@apollo/client';

// This is the Mutation we call when we hit "Send"
export const SEND_MESSAGE = gql`
  mutation Chat($text: String!) {
    chat(text: $text) {
      id
      text
      sender
    }
  }
`;