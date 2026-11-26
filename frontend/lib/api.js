import { ApolloClient, InMemoryCache, HttpLink } from "@apollo/client";

const getApiUrl = () => {
  if (process.env.NEXT_PUBLIC_GRAPHQL_API_URL) {
    return process.env.NEXT_PUBLIC_GRAPHQL_API_URL;
  }
  if (typeof window !== "undefined" && window.location.hostname) {
    return `http://${window.location.hostname}:4000/graphql`;
  }
  return "http://localhost:4000/graphql";
};

const httpLink = new HttpLink({
  uri: getApiUrl(),
});

const client = new ApolloClient({
  link: httpLink,
  cache: new InMemoryCache(),
});

export default client;
