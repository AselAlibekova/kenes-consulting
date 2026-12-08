FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY Kenes.Api/Kenes.Api.csproj Kenes.Api/
RUN dotnet restore Kenes.Api/Kenes.Api.csproj
COPY Kenes.Api/ Kenes.Api/
RUN dotnet publish Kenes.Api/Kenes.Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /app .
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "Kenes.Api.dll"]
